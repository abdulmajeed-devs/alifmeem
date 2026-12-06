mod device;
mod window;

use crate::{
    api::Api,
    model::{self, Asr, Cache, History, Month, Place, Prayer, Recording, Settings, Storage},
};
use chrono::{DateTime, NaiveDate, Utc};
use chrono_tz::Asia::Karachi;
use device::{Audio, Location, LocationStep};
use std::{
    cell::RefCell,
    env, mem,
    path::Path,
    ptr::{null, null_mut},
    sync::mpsc::{self, Receiver, Sender},
    thread,
    time::{Duration, Instant},
};
use window::{Card, Controls, Scale};
use windows_sys::Win32::{
    Foundation::{CloseHandle, GetLastError, ERROR_ALREADY_EXISTS, HANDLE, HWND, LPARAM, LRESULT, WPARAM},
    Graphics::Gdi::InvalidateRect,
    System::{
        LibraryLoader::GetModuleHandleW,
        RemoteDesktop::{
            WTSFreeMemory, WTSQuerySessionInformationW, WTSRegisterSessionNotification,
            WTSUnRegisterSessionNotification, WTSSessionInfoEx, NOTIFY_FOR_THIS_SESSION, WTSINFOEXW,
            WTS_CURRENT_SESSION, WTS_SESSIONSTATE_LOCK, WTS_SESSIONSTATE_UNLOCK,
        },
        Threading::CreateMutexW,
    },
    UI::{
        Controls::DRAWITEMSTRUCT,
        Input::KeyboardAndMouse::{GetFocus, VK_TAB},
        WindowsAndMessaging::*,
    },
};

thread_local! {
    static APP: RefCell<Option<App>> = const { RefCell::new(None) };
}

const HEARTBEAT: usize = 1;
const RETRY: Duration = Duration::from_secs(300);
const CLASS_MUTEX: &str = "Local\\AlifMeemDesktop";

enum Response {
    Places(u64, Result<Vec<Place>, String>),
    Calendar(u64, NaiveDate, Result<Month, String>),
}

struct App {
    host: HWND,
    overlay: HWND,
    scale: Scale,
    controls: Controls,
    storage: Storage,
    settings: Settings,
    cache: Cache,
    history: History,
    api: Api,
    send: Sender<Response>,
    receive: Receiver<Response>,
    location: Option<Location>,
    places: Vec<Place>,
    audio: Option<Audio>,
    prayer: Option<Prayer>,
    today: NaiveDate,
    previous_tick: Option<(DateTime<Utc>, Instant)>,
    next_refresh: Instant,
    pending_calendars: usize,
    calendar_generation: u64,
    place_generation: u64,
    locked: bool,
    session_notifications: bool,
    suspended: bool,
    card: Card,
    shown_alpha: Option<u8>,
    taskbar_created: u32,
    tray_ready: bool,
}

impl App {
    unsafe fn new(host: HWND, overlay: HWND, scale: Scale, storage: Storage, api: Api) -> Self {
        let mut settings: Settings = storage.read("settings.json");
        settings.recording = Some(settings.recording(storage.has_custom_audio()));
        let mut cache: Cache = storage.read("schedule.json");
        cache.select(settings.place.as_ref().map(|place| place.id));
        let history = storage.read("played.json");
        let (send, receive) = mpsc::channel();
        let mut controls = Controls::new(host, scale);
        controls.reflow();
        controls.set_settings(&settings);
        window::place_overlay(overlay, scale);
        Self {
            host, overlay, scale, controls, storage, settings, cache, history,
            api, send, receive,
            location: None, places: Vec::new(), audio: None, prayer: None,
            today: model::pakistan_date(Utc::now()), previous_tick: None,
            next_refresh: Instant::now(), pending_calendars: 0,
            calendar_generation: 0, place_generation: 0,
            locked: session_locked().unwrap_or(false),
            session_notifications: WTSRegisterSessionNotification(host, NOTIFY_FOR_THIS_SESSION) != 0,
            suspended: false,
            card: Card::default(), shown_alpha: None,
            taskbar_created: RegisterWindowMessageW(window::wide("TaskbarCreated").as_ptr()),
            tray_ready: window::tray(host, true),
        }
    }

    unsafe fn status(&self, message: &str) {
        window::set_text(self.controls.status, message);
    }

    fn reset_clock(&mut self, now: DateTime<Utc>) {
        self.previous_tick = None;
        self.prayer = model::next_prayer(&self.cache, self.settings.asr, now);
    }

    unsafe fn tick(&mut self) {
        let now = Utc::now();
        let instant = Instant::now();
        if self.suspended {
            return;
        }
        if !self.session_notifications {
            if let Some(locked) = session_locked().filter(|locked| *locked != self.locked) {
                self.set_locked(locked);
            }
        }
        let today = model::pakistan_date(now);
        if today != self.today {
            self.today = today;
            self.next_refresh = instant;
        }
        if let Some(completed) = self.audio.as_ref().and_then(Audio::completed) {
            self.stop_audio();
            if !completed {
                self.status("The recording could not play. Choose another MP3 and preview it.");
            }
        }
        self.advance_prayer(now, instant);
        self.poll_location();
        while let Ok(response) = self.receive.try_recv() {
            self.accept(response, now);
        }
        if instant >= self.next_refresh {
            self.refresh(false);
        }
        self.refresh_overlay(now);
    }

    unsafe fn advance_prayer(&mut self, now: DateTime<Utc>, instant: Instant) {
        let previous = self.previous_tick.replace((now, instant));
        let continuous = previous.is_some_and(|(wall, clock)| {
            let elapsed_ms = instant.duration_since(clock).as_millis() as i64;
            let wall_ms = (now - wall).num_milliseconds();
            elapsed_ms <= 30_000 && wall_ms >= 0 && (wall_ms - elapsed_ms).abs() <= 2_000
        });
        if !continuous {
            self.prayer = model::next_prayer(&self.cache, self.settings.asr, now);
            return;
        }
        if let (Some(prayer), Some((wall, _))) = (self.prayer.clone(), previous) {
            let alert_at = prayer.at - chrono::TimeDelta::minutes(self.settings.reminder.lead_minutes());
            if prayer.at <= now {
                self.prayer = model::next_prayer(&self.cache, self.settings.asr, now);
            }
            if !self.settings.azan_enabled || alert_at <= wall || alert_at > now {
                return;
            }
            let unlocked = !self.locked
                && session_locked().map(|locked| !locked).unwrap_or(self.session_notifications);
            let should_play = unlocked
                && (now - alert_at).num_seconds() <= 30
                && self.history.insert(prayer.key());
            if should_play {
                let earliest = (self.today - chrono::Days::new(7)).to_string();
                self.history.retain(|key| key.as_str() >= earliest.as_str());
                if self.storage.write("played.json", &self.history).is_err() {
                    self.status("Could not save playback history for this session.");
                }
                self.start_audio(self.settings.recording(false), self.settings.volume, Some(prayer.name));
            }
        } else if self.prayer.is_none() {
            self.prayer = model::next_prayer(&self.cache, self.settings.asr, now);
        }
    }

    unsafe fn stop_audio(&mut self) {
        if self.audio.take().is_some_and(|audio| audio.preview) {
            self.controls.set_preview(false);
        }
    }

    unsafe fn start_audio(&mut self, recording: Recording, volume: u8, prayer: Option<&'static str>) {
        if self.locked || self.suspended {
            return;
        }
        self.stop_audio();
        let path = match self.storage.playback_path(recording) {
            Ok(path) => path,
            Err(error) => return self.status(&format!("Could not open the recording. {error}")),
        };
        match Audio::start(&path, volume, prayer) {
            Ok(audio) => {
                self.controls.set_preview(audio.preview);
                self.audio = Some(audio);
            }
            Err(error) => self.status(&error),
        }
    }

    unsafe fn poll_location(&mut self) {
        let Some(location) = self.location.take() else { return };
        match location.advance() {
            Ok(LocationStep::Pending(location)) => self.location = Some(location),
            Ok(LocationStep::Found(lat, lon)) => {
                self.status("Finding the nearest Alif Meem place…");
                self.lookup(move |api| api.nearest(lat, lon).map(|place| vec![place]));
            }
            Err(error) => self.status(&error),
        }
    }

    unsafe fn clear_lookup(&mut self) {
        if let Some(location) = self.location.take() {
            location.cancel();
        }
        self.place_generation = self.place_generation.wrapping_add(1);
        self.places.clear();
        self.controls.set_results(&self.places);
    }

    unsafe fn lookup(&self, query: impl FnOnce(Api) -> Result<Vec<Place>, String> + Send + 'static) {
        let api = self.api.clone();
        let sender = self.send.clone();
        let generation = self.place_generation;
        if thread::Builder::new().name("alifmeem-place".into()).spawn(move || {
            let _ = sender.send(Response::Places(generation, query(api)));
        }).is_err() {
            self.status("Could not start the location lookup.");
        }
    }

    unsafe fn refresh(&mut self, force: bool) {
        let instant = Instant::now();
        self.next_refresh = instant + RETRY;
        let Some(id) = self.settings.place.as_ref().map(|place| place.id) else { return };
        if self.pending_calendars > 0 {
            return;
        }
        for month in model::wanted_months(self.today) {
            let key = model::month_key(month);
            if !force && self.cache.months.get(&key).is_some_and(|saved| saved.fetched_on == self.today) {
                continue;
            }
            let sender = self.send.clone();
            let api = self.api.clone();
            let generation = self.calendar_generation;
            match thread::Builder::new().name("alifmeem-calendar".into()).spawn(move || {
                let response = api.month(id, month);
                let _ = sender.send(Response::Calendar(generation, month, response));
            }) {
                Ok(_) => self.pending_calendars += 1,
                Err(_) => self.status("Could not start the schedule refresh."),
            }
        }
        if self.pending_calendars > 0 {
            self.status("Updating prayer schedule…");
        }
    }

    unsafe fn accept(&mut self, response: Response, now: DateTime<Utc>) {
        match response {
            Response::Places(generation, result) if generation == self.place_generation => match result {
                Ok(places) => {
                    self.places = places;
                    self.controls.set_results(&self.places);
                    self.status(if self.places.is_empty() { "No match. Try a nearby city or a different spelling." }
                        else { "Confirm the location with Use selected place." });
                }
                Err(error) => self.status(&error),
            },
            Response::Calendar(generation, month, result) if generation == self.calendar_generation => {
                self.pending_calendars -= 1;
                match result {
                    Ok(calendar) => {
                        self.cache.update(model::month_key(month), calendar, self.today);
                        self.prayer = model::next_prayer(&self.cache, self.settings.asr, now);
                        if self.storage.write("schedule.json", &self.cache).is_ok() {
                            self.status("Prayer schedule updated.");
                        } else {
                            self.status("Schedule loaded. Windows could not save it for offline use.");
                        }
                    }
                    Err(error) => {
                        let hint = if self.cache.day(self.today).is_some() {
                            "Using saved prayer times."
                        } else {
                            "Schedule unavailable. Try Refresh schedule."
                        };
                        self.status(&format!("{error} {hint}"));
                    }
                }
            }
            _ => {}
        }
    }

    unsafe fn choose_place(&mut self) {
        let Some(place) = self.controls.selected_result().and_then(|index| self.places.get(index)).cloned() else {
            return self.status("Search for a place and select a result first.");
        };
        let mut settings = self.settings.clone();
        settings.place = Some(place.clone());
        if self.save(settings) {
            self.cache.select(Some(place.id));
            self.calendar_generation = self.calendar_generation.wrapping_add(1);
            self.pending_calendars = 0;
            self.reset_clock(Utc::now());
            let _ = self.storage.write("schedule.json", &self.cache);
            self.refresh(true);
        }
    }

    unsafe fn save(&mut self, settings: Settings) -> bool {
        if self.storage.write("settings.json", &settings).is_err() {
            self.status("Could not save your settings.");
            return false;
        }
        self.settings = settings;
        self.controls.set_place(self.settings.place.as_ref());
        self.reset_clock(Utc::now());
        self.status("Settings saved.");
        true
    }

    unsafe fn import_audio(&mut self, path: &Path) {
        if self.audio.as_ref().is_some_and(|audio| !audio.preview) {
            return self.status("Lock Windows or wait for the Azan to finish before changing the recording.");
        }
        if !path.extension().is_some_and(|extension| extension.eq_ignore_ascii_case("mp3")) {
            return self.status("Choose an MP3 file.");
        }
        self.stop_audio();
        match self.storage.import_audio(path) {
            Ok(()) => {
                self.controls.select_recording(Recording::Custom);
                self.status("Custom MP3 added. Preview it, then save settings.");
            }
            Err(error) => self.status(&format!("Could not import the recording. {error}")),
        }
    }

    unsafe fn command(&mut self, id: u16) {
        match id {
            window::OPEN => {
                ShowWindow(self.host, SW_RESTORE);
                SetForegroundWindow(self.host);
            }
            window::SEARCH => {
                let query = window::text(self.controls.query);
                let query = query.trim().chars().take(120).collect::<String>();
                if query.chars().count() < 2 {
                    return self.status("Enter at least two letters to search for a city.");
                }
                self.clear_lookup();
                self.status("Searching Alif Meem…");
                self.lookup(move |api| api.search(&query));
            }
            window::DETECT => {
                self.clear_lookup();
                self.status("Waiting for Windows location permission…");
                match Location::request() {
                    Ok(location) => self.location = Some(location),
                    Err(_) => self.status("Location is unavailable. Search manually or check Windows Location settings."),
                }
            }
            window::USE_PLACE => self.choose_place(),
            window::REFRESH => {
                if self.settings.place.is_none() {
                    self.status("Choose a location before refreshing the schedule.");
                } else {
                    self.refresh(true);
                }
            }
            window::SAVE => match self.controls.read_settings(self.settings.place.clone()) {
                Ok(settings) if settings.azan_enabled
                    && matches!(settings.recording(false), Recording::Custom)
                    && !self.storage.has_custom_audio() =>
                {
                    self.status("Choose a custom MP3 or select a built-in recording.");
                }
                Ok(settings) => { self.save(settings); }
                Err(error) => self.status(error),
            },
            window::PREVIEW => match self.audio.as_ref() {
                Some(audio) if audio.preview => self.stop_audio(),
                Some(_) => self.status("An Azan is playing. Lock Windows or wait for playback to finish."),
                None => match self.controls.read_volume() {
                    Ok(volume) => self.start_audio(self.controls.recording(), volume, None),
                    Err(error) => self.status(error),
                },
            },
            window::STOP if self.settings.stop_from_tray => self.stop_audio(),
            _ => {}
        }
        self.refresh_overlay(Utc::now());
    }

    unsafe fn set_locked(&mut self, locked: bool) {
        self.locked = locked;
        if locked {
            self.stop_audio();
        }
        self.reset_clock(Utc::now());
        self.refresh_overlay(Utc::now());
    }

    unsafe fn refresh_overlay(&mut self, now: DateTime<Utc>) {
        let Some(place) = self.settings.place.as_ref() else { return };
        if self.locked || self.suspended || !self.settings.overlay {
            if self.shown_alpha.take().is_some() {
                ShowWindow(self.overlay, SW_HIDE);
            }
            return;
        }
        let todays_cache = self.cache.months.get(&model::month_key(self.today));
        let detail = if todays_cache.is_some_and(|month| month.fetched_on == self.today) {
            format!("{} · Pakistan time", place.name)
        } else {
            format!("{} · saved schedule", place.name)
        };
        let (card, alpha) = if let Some(name) = self.audio.as_ref().and_then(|audio| audio.prayer) {
            let detail = if self.settings.stop_from_tray {
                "Win+L or Stop Azan in the tray"
            } else {
                "Win+L to stop the Azan"
            };
            (Card { headline: format!("{name} prayer"), value: "Azan playing".into(), detail: detail.into() }, 255)
        } else if let Some(prayer) = self.prayer.as_ref() {
            let left = ((prayer.at - now).num_milliseconds().max(0) + 999) / 1000;
            let time = format!("{:02}:{:02}:{:02}", left / 3600, (left % 3600) / 60, left % 60);
            let at = prayer.at.with_timezone(&Karachi).format("%-I:%M %p").to_string();
            let school = if prayer.name != "Asr" { "" } else if matches!(self.settings.asr, Asr::Shafi) {
                " (Shafi‘i)"
            } else {
                " (Hanafi)"
            };
            (
                Card { headline: format!("{}{school} · {at}", prayer.name), value: time, detail },
                model::opacity(left, self.settings.fixed_opacity),
            )
        } else {
            (Card { headline: "Alif Meem prayer times".into(), value: "Schedule unavailable".into(), detail: place.name.clone() }, 255)
        };
        let first_paint = self.shown_alpha.is_none();
        if self.shown_alpha != Some(alpha) {
            SetLayeredWindowAttributes(self.overlay, 0, alpha, LWA_ALPHA);
            self.shown_alpha = Some(alpha);
        }
        if self.card != card || first_paint {
            self.card = card;
            InvalidateRect(self.overlay, null(), 0);
        }
        if first_paint {
            ShowWindow(self.overlay, SW_SHOWNOACTIVATE);
        }
    }
}

unsafe fn session_locked() -> Option<bool> {
    let mut buffer = null_mut();
    let mut size = 0;
    if WTSQuerySessionInformationW(null_mut(), WTS_CURRENT_SESSION, WTSSessionInfoEx, &mut buffer, &mut size) == 0 {
        return None;
    }
    let flags = if !buffer.is_null() && size as usize >= mem::size_of::<WTSINFOEXW>() {
        let info = &*buffer.cast::<WTSINFOEXW>();
        (info.Level == 1).then(|| info.Data.WTSInfoExLevel1.SessionFlags as u32)
    } else {
        None
    };
    WTSFreeMemory(buffer.cast());
    match flags {
        Some(WTS_SESSIONSTATE_LOCK) => Some(true),
        Some(WTS_SESSIONSTATE_UNLOCK) => Some(false),
        _ => None,
    }
}

fn with_app<R>(action: impl FnOnce(&mut App) -> R) -> Option<R> {
    APP.with(|cell| cell.try_borrow_mut().ok()?.as_mut().map(action))
}

unsafe fn dispatch_command(hwnd: HWND, id: u16) {
    match id {
        window::EXIT => { DestroyWindow(hwnd); }
        window::ADD_AUDIO => {
            if let Some(path) = window::choose_audio(hwnd) {
                with_app(|app| app.import_audio(&path));
            }
        }
        _ => { with_app(|app| app.command(id)); }
    }
}

unsafe extern "system" fn host_proc(hwnd: HWND, message: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    match message {
        WM_GETMINMAXINFO => {
            let scale = with_app(|app| app.scale).unwrap_or_else(|| Scale::system());
            window::constrain_window(scale, &mut *(lparam as *mut MINMAXINFO));
        }
        WM_SIZE => { with_app(|app| app.controls.reflow()); }
        WM_VSCROLL if lparam == 0 => {
            with_app(|app| app.controls.scroll_bar((wparam & 0xffff) as i32));
        }
        WM_MOUSEWHEEL => {
            with_app(|app| app.controls.scroll_wheel(((wparam >> 16) as i16) as i32));
        }
        WM_ERASEBKGND => return 1,
        WM_PAINT => {
            if with_app(|app| app.controls.paint()).is_none() {
                return DefWindowProcW(hwnd, message, wparam, lparam);
            }
        }
        WM_CTLCOLOREDIT | WM_CTLCOLORLISTBOX | WM_CTLCOLORBTN | WM_CTLCOLORSTATIC => {
            if let Some(brush) = with_app(|app| app.controls.control_color(message, wparam as _, lparam as HWND)) {
                return brush as LRESULT;
            }
            return DefWindowProcW(hwnd, message, wparam, lparam);
        }
        WM_DRAWITEM if lparam != 0 => {
            let item = &*(lparam as *const DRAWITEMSTRUCT);
            if with_app(|app| app.controls.draw_button(item)) == Some(true) {
                return 1;
            }
            return DefWindowProcW(hwnd, message, wparam, lparam);
        }
        WM_TIMER if wparam == HEARTBEAT => { with_app(|app| app.tick()); }
        WM_COMMAND => {
            let id = (wparam & 0xffff) as u16;
            let notification = ((wparam >> 16) & 0xffff) as u16;
            if id == window::RESULTS && notification == LBN_DBLCLK as u16 {
                dispatch_command(hwnd, window::USE_PLACE);
            } else if id != 0 && id != window::RESULTS && notification == 0 {
                dispatch_command(hwnd, id);
            }
        }
        window::SHOW_MESSAGE => dispatch_command(hwnd, window::OPEN),
        window::TRAY_MESSAGE => match lparam as u32 {
            WM_LBUTTONUP => dispatch_command(hwnd, window::OPEN),
            WM_RBUTTONUP | WM_CONTEXTMENU => {
                let can_stop = with_app(|app| app.settings.stop_from_tray && app.audio.is_some()).unwrap_or(false);
                let id = window::tray_menu(hwnd, can_stop);
                if id != 0 {
                    dispatch_command(hwnd, id);
                }
            }
            _ => {}
        },
        WM_WTSSESSION_CHANGE => match wparam as u32 {
            WTS_SESSION_LOCK | WTS_CONSOLE_DISCONNECT | WTS_REMOTE_DISCONNECT => {
                with_app(|app| app.set_locked(true));
            }
            WTS_SESSION_UNLOCK => { with_app(|app| app.set_locked(false)); }
            WTS_CONSOLE_CONNECT | WTS_REMOTE_CONNECT => {
                if let Some(locked) = session_locked() {
                    with_app(|app| app.set_locked(locked));
                }
            }
            _ => {}
        },
        WM_POWERBROADCAST => {
            with_app(|app| {
                match wparam as u32 {
                    PBT_APMSUSPEND => {
                        app.suspended = true;
                        app.stop_audio();
                    }
                    PBT_APMRESUMEAUTOMATIC | PBT_APMRESUMESUSPEND => {
                        app.suspended = false;
                        app.locked = session_locked().unwrap_or(app.locked);
                        app.next_refresh = Instant::now();
                    }
                    _ => return,
                }
                app.reset_clock(Utc::now());
                app.refresh_overlay(Utc::now());
            });
            return 1;
        }
        WM_TIMECHANGE => { with_app(|app| app.reset_clock(Utc::now())); }
        WM_DISPLAYCHANGE | WM_SETTINGCHANGE => { with_app(|app| window::place_overlay(app.overlay, app.scale)); }
        WM_CLOSE => {
            if with_app(|app| app.tray_ready).unwrap_or(false) {
                ShowWindow(hwnd, SW_HIDE);
            } else {
                DestroyWindow(hwnd);
            }
        }
        WM_DESTROY => {
            KillTimer(hwnd, HEARTBEAT);
            WTSUnRegisterSessionNotification(hwnd);
            window::tray(hwnd, false);
            PostQuitMessage(0);
        }
        _ => {
            if with_app(|app| {
                if message == app.taskbar_created && app.taskbar_created != 0 {
                    app.tray_ready = window::tray(hwnd, true);
                    true
                } else {
                    false
                }
            }) != Some(true) {
                return DefWindowProcW(hwnd, message, wparam, lparam);
            }
        }
    }
    0
}

unsafe extern "system" fn overlay_proc(hwnd: HWND, message: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    match message {
        WM_NCHITTEST => HTTRANSPARENT as LRESULT,
        WM_MOUSEACTIVATE => MA_NOACTIVATE as LRESULT,
        WM_PAINT => {
            if with_app(|app| window::paint(hwnd, app.scale, &app.card)).is_none() {
                return DefWindowProcW(hwnd, message, wparam, lparam);
            }
            0
        }
        _ => DefWindowProcW(hwnd, message, wparam, lparam),
    }
}

struct InstanceLock(HANDLE);

impl Drop for InstanceLock {
    fn drop(&mut self) {
        unsafe { CloseHandle(self.0); }
    }
}

pub fn run() -> Result<(), String> {
    let _runtime = device::Runtime::enter().map_err(|error| format!("Windows runtime: {error}"))?;
    unsafe {
        let handle = CreateMutexW(null(), 0, window::wide(CLASS_MUTEX).as_ptr());
        let last_error = GetLastError();
        if handle.is_null() {
            return Err("Could not start the desktop app.".into());
        }
        let _guard = InstanceLock(handle);
        if last_error == ERROR_ALREADY_EXISTS {
            let host = FindWindowW(window::wide(window::HOST_CLASS).as_ptr(), null());
            if !host.is_null() {
                PostMessageW(host, window::SHOW_MESSAGE, 0, 0);
            }
            return Ok(());
        }
        SetProcessDPIAware();
        let scale = Scale::system();
        let instance = GetModuleHandleW(null());
        let api = Api::new();
        let storage = Storage::open(api.storage_folder())
            .map_err(|error| format!("Could not open the app data folder. {error}"))?;
        if !window::register(instance, window::HOST_CLASS, Some(host_proc), true)
            || !window::register(instance, window::OVERLAY_CLASS, Some(overlay_proc), false)
        {
            return Err("Could not register the desktop windows.".into());
        }
        let (host, overlay) = window::create(instance, scale)?;
        let mut app = App::new(host, overlay, scale, storage, api);
        let background = env::args_os().any(|arg| arg == "--background");
        let show = !background || app.settings.place.is_none() || !app.tray_ready;
        app.reset_clock(Utc::now());
        APP.with(|cell| *cell.borrow_mut() = Some(app));
        if show {
            ShowWindow(host, SW_SHOW);
        }
        let mut message: MSG = mem::zeroed();
        let result = if SetTimer(host, HEARTBEAT, 250, None) == 0 {
            Err("Could not start the countdown timer.".into())
        } else {
            loop {
                match GetMessageW(&mut message, null_mut(), 0, 0) {
                    -1 => break Err("The Windows message loop failed.".into()),
                    0 => break Ok(()),
                    _ => {
                        if IsWindowVisible(host) == 0 || IsDialogMessageW(host, &message) == 0 {
                            TranslateMessage(&message);
                            DispatchMessageW(&message);
                        } else if message.message == WM_KEYDOWN && message.wParam == usize::from(VK_TAB) {
                            with_app(|app| app.controls.reveal_focus(GetFocus()));
                        }
                    }
                }
            }
        };
        if IsWindow(host) != 0 {
            DestroyWindow(host);
        }
        DestroyWindow(overlay);
        APP.with(|cell| { cell.borrow_mut().take(); });
        result
    }
}

pub fn startup_error(error: &str) {
    unsafe {
        MessageBoxW(null_mut(), window::wide(error).as_ptr(), window::wide("Alif Meem").as_ptr(), MB_OK | MB_ICONERROR);
    }
}
