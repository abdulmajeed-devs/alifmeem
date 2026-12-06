use super::{
    font, rgb, set_text, text, typeface, wide, Scale, ADD_AUDIO, BRASS, CELADON, CREAM,
    DETECT, FOREST, FOREST_DARK, PREVIEW, REFRESH, RESULTS, SAVE, SEARCH, USE_PLACE,
};
use crate::model::{Asr, Place, Recording, Reminder, Settings};
use std::{mem, ptr::{null, null_mut}};
use windows_sys::Win32::{
    Foundation::{COLORREF, HWND, LPARAM, POINT, RECT},
    Graphics::Gdi::*,
    System::SystemServices::SS_NOPREFIX,
    UI::{
        Controls::{
            DRAWITEMSTRUCT, SetScrollInfo, EM_SETCUEBANNER, EM_SETLIMITTEXT,
            EM_SETMARGINS, ODS_DISABLED, ODS_FOCUS, ODS_SELECTED, ODT_BUTTON,
        },
        WindowsAndMessaging::*,
    },
};

const PAGE: COLORREF = rgb(250, 249, 244);
const SURFACE: COLORREF = rgb(255, 254, 250);
const LINE: COLORREF = rgb(212, 217, 207);
const INK: COLORREF = rgb(25, 46, 38);
const MUTED: COLORREF = rgb(83, 97, 89);
const ACCENT: COLORREF = rgb(33, 100, 72);
const ACCENT_SOFT: COLORREF = rgb(233, 240, 228);
const INPUT: COLORREF = rgb(255, 255, 255);
const MARGIN: i32 = 20;
const GAP: i32 = 14;
const HEADER_HEIGHT: i32 = 89;
const PANEL_HEIGHT: i32 = 230;
const DISPLAY_COLUMNS_MIN: i32 = 426;

#[derive(Clone, Copy)]
struct Area {
    x: i32,
    y: i32,
    w: i32,
    h: i32,
}

impl Area {
    fn rect(self, scale: Scale, scroll: i32) -> RECT {
        let mut bounds = scale.rect(self.x, self.y, self.w, self.h);
        bounds.top -= scroll;
        bounds.bottom -= scroll;
        bounds
    }

    fn bottom(self) -> i32 {
        self.y + self.h
    }

    fn row(self, y: i32, h: i32) -> Self {
        Self { x: self.x + 16, y: self.y + y, w: self.w - 32, h }
    }

    fn split(self, left_width: i32) -> (Self, Self) {
        let gap = 8;
        let right = Self { x: self.x + left_width + gap, w: self.w - left_width - gap, ..self };
        (Self { w: left_width, ..self }, right)
    }
}

struct Layout {
    header: Area,
    location: Area,
    audio: Area,
    display: Area,
    footer: Area,
}

impl Layout {
    fn new(width: i32) -> Self {
        let header = Area { x: 0, y: 0, w: width, h: HEADER_HEIGHT };
        let page_width = (width - MARGIN * 2).min(1020);
        let x = (width - page_width) / 2;
        let wide = width >= 786;
        let y = header.bottom() + GAP;
        let column = if wide { (page_width - GAP) / 2 } else { page_width };
        let location = Area { x, y, w: column, h: PANEL_HEIGHT };
        let audio = if wide {
            Area { x: x + column + GAP, w: page_width - column - GAP, ..location }
        } else {
            Area { y: location.bottom() + GAP, ..location }
        };
        let display_height = if page_width < DISPLAY_COLUMNS_MIN { 151 } else { 105 };
        let display = Area { x, y: audio.bottom() + GAP, w: page_width, h: display_height };
        let footer = Area { x, y: display.bottom() + 3, w: page_width, h: 68 };
        Self { header, location, audio, display, footer }
    }
}

struct Factory {
    host: HWND,
    body: HFONT,
    heading: HFONT,
    button: HFONT,
}

impl Factory {
    unsafe fn item(&self, class: &str, title: &str, id: u16, style: u32, ex_style: u32, font: HFONT) -> HWND {
        let control = CreateWindowExW(
            ex_style, wide(class).as_ptr(), wide(title).as_ptr(), WS_CHILD | WS_VISIBLE | style,
            0, 0, 0, 0, self.host, usize::from(id) as HMENU, null_mut(), null_mut(),
        );
        SendMessageW(control, WM_SETFONT, font as usize, 0);
        control
    }

    unsafe fn label(&self, title: &str, font: HFONT) -> HWND {
        self.item("STATIC", title, 0, SS_NOPREFIX, 0, font)
    }

    unsafe fn heading(&self, title: &str) -> HWND {
        self.label(title, self.heading)
    }

    unsafe fn edit(&self, style: u32) -> HWND {
        let control = self.item("EDIT", "", 0, style | WS_TABSTOP, WS_EX_CLIENTEDGE, self.body);
        SendMessageW(control, EM_SETMARGINS, (EC_LEFTMARGIN | EC_RIGHTMARGIN) as usize, 0x0006_0006);
        control
    }

    unsafe fn button(&self, title: &str, id: u16) -> HWND {
        self.item("BUTTON", title, id, BS_OWNERDRAW as u32 | WS_TABSTOP, 0, self.button)
    }

    unsafe fn checkbox(&self, title: &str) -> HWND {
        self.item("BUTTON", title, 0, BS_AUTOCHECKBOX as u32 | WS_TABSTOP, 0, self.body)
    }

    unsafe fn select(&self, names: impl IntoIterator<Item = &'static str>) -> HWND {
        let control = self.item("COMBOBOX", "", 0, CBS_DROPDOWNLIST as u32 | WS_TABSTOP, 0, self.body);
        for name in names {
            SendMessageW(control, CB_ADDSTRING, 0, wide(name).as_ptr() as LPARAM);
        }
        control
    }
}

pub struct Controls {
    pub query: HWND,
    pub results: HWND,
    pub status: HWND,
    host: HWND,
    scale: Scale,
    scroll: i32,
    wheel_delta: i32,
    header: [HWND; 2],
    location_title: HWND,
    place: HWND,
    search: HWND,
    detect: HWND,
    use_place: HWND,
    refresh: HWND,
    audio_title: HWND,
    azan: HWND,
    recording_label: HWND,
    recording: HWND,
    volume_label: HWND,
    volume: HWND,
    reminder_label: HWND,
    reminder: HWND,
    preview: HWND,
    custom: HWND,
    stop_hint: HWND,
    display_title: HWND,
    shafi: HWND,
    overlay: HWND,
    fixed: HWND,
    tray_stop: HWND,
    save: HWND,
    fonts: [HFONT; 4],
    brushes: [HBRUSH; 4],
}

impl Controls {
    pub unsafe fn new(host: HWND, scale: Scale) -> Self {
        let body = font(scale, 15, 400);
        let heading = font(scale, 19, 650);
        let button = font(scale, 15, 600);
        let brand = typeface(scale, 32, 400, "Georgia");
        let ui = Factory { host, body, heading, button };
        let location_title = ui.heading("Prayer location");
        let place = ui.label("", body);
        let query = ui.edit(ES_AUTOHSCROLL as u32);
        SendMessageW(query, EM_SETCUEBANNER, 0, wide("Search for a city in Pakistan").as_ptr() as LPARAM);
        let search = ui.button("Search", SEARCH);
        let results = ui.item(
            "LISTBOX", "", RESULTS,
            WS_VSCROLL | WS_TABSTOP | (LBS_NOTIFY | LBS_NOINTEGRALHEIGHT) as u32, WS_EX_CLIENTEDGE, body,
        );
        let use_place = ui.button("Use selected place", USE_PLACE);
        let detect = ui.button("Detect location", DETECT);
        let refresh = ui.button("Refresh schedule", REFRESH);
        let controls = Self {
            host, scale, scroll: 0, wheel_delta: 0, query, results,
            header: [ui.label("Alif Meem", brand), ui.label("Prayer countdown and Azan reminders", body)],
            location_title, place, search, detect, use_place, refresh,
            audio_title: ui.heading("Azan and reminders"),
            azan: ui.checkbox("Enable Azan reminders"),
            recording_label: ui.label("Recording", body),
            recording: ui.select(Recording::OPTIONS.map(|(_, title)| title)),
            volume_label: ui.label("Volume (%)", body),
            volume: ui.edit(ES_NUMBER as u32),
            reminder_label: ui.label("Play reminder", body),
            reminder: ui.select(Reminder::OPTIONS.map(|(_, title)| title)),
            preview: ui.button("Preview audio", PREVIEW),
            custom: ui.button("Choose custom MP3", ADD_AUDIO),
            stop_hint: ui.label("Win+L stops playback", body),
            display_title: ui.heading("Countdown and display"),
            shafi: ui.checkbox("Use Shafi‘i Asr timing"),
            overlay: ui.checkbox("Show countdown overlay"),
            fixed: ui.checkbox("Keep overlay fully visible"),
            tray_stop: ui.checkbox("Allow Stop Azan in the tray"),
            save: ui.button("Save settings", SAVE),
            status: ui.label("Search for a city or detect your location.", body),
            fonts: [body, heading, button, brand],
            brushes: [PAGE, SURFACE, FOREST, INPUT].map(|color| CreateSolidBrush(color)),
        };
        SendMessageW(controls.volume, EM_SETLIMITTEXT, 3, 0);
        controls
    }

    unsafe fn client(&self) -> RECT {
        let mut client = mem::zeroed();
        GetClientRect(self.host, &mut client);
        client
    }

    fn layout(&self, client: RECT) -> Layout {
        Layout::new(client.right * 96 / self.scale.0)
    }

    pub unsafe fn reflow(&mut self) {
        self.scroll_to(self.scroll);
    }

    unsafe fn scroll_to(&mut self, position: i32) {
        let client = self.client();
        if client.bottom <= 0 || client.right <= 0 {
            return;
        }
        let layout = self.layout(client);
        let scroll = SCROLLINFO {
            cbSize: mem::size_of::<SCROLLINFO>() as u32,
            fMask: SIF_RANGE | SIF_PAGE | SIF_POS | SIF_DISABLENOSCROLL,
            nMin: 0,
            nMax: self.scale.px(layout.footer.bottom()) - 1,
            nPage: client.bottom as u32,
            nPos: position,
            nTrackPos: 0,
        };
        self.scroll = SetScrollInfo(self.host, SB_VERT, &scroll, 1);
        let position = |handle, area: Area| {
            let rect = area.rect(self.scale, self.scroll);
            SetWindowPos(handle, null_mut(), rect.left, rect.top, rect.right - rect.left,
                rect.bottom - rect.top, SWP_NOACTIVATE | SWP_NOZORDER);
        };
        let header = layout.header;
        position(self.header[0], Area { x: layout.location.x + 2, y: 13, w: header.w - 44, h: 38 });
        position(self.header[1], Area { x: layout.location.x + 3, y: 54, w: header.w - 44, h: 24 });

        let panel = layout.location;
        position(self.location_title, panel.row(12, 26));
        let (place, refresh) = panel.row(43, 28).split(panel.w - 170);
        position(self.place, Area { y: place.y + 4, ..place });
        position(self.refresh, refresh);
        let (query, search) = panel.row(81, 30).split(panel.w - 124);
        position(self.query, query);
        position(self.search, search);
        position(self.results, panel.row(121, 58));
        let (use_place, detect) = panel.row(189, 29).split((panel.w - 40) / 2);
        position(self.use_place, use_place);
        position(self.detect, detect);

        let panel = layout.audio;
        position(self.audio_title, panel.row(12, 26));
        position(self.azan, panel.row(43, 28));
        let (recording_label, volume_label) = panel.row(82, 18).split(panel.w - 119);
        position(self.recording_label, recording_label);
        position(self.volume_label, volume_label);
        let (recording, volume) = panel.row(104, 142).split(panel.w - 119);
        position(self.recording, recording);
        position(self.volume, Area { h: 28, ..volume });
        let (reminder, preview) = panel.row(157, 132).split(panel.w - 170);
        position(self.reminder_label, panel.row(137, 18));
        position(self.reminder, reminder);
        position(self.preview, Area { h: 28, ..preview });
        let (custom, hint) = panel.row(189, 29).split((panel.w - 40) / 2);
        position(self.custom, custom);
        position(self.stop_hint, Area { y: hint.y + 6, h: 20, ..hint });

        let panel = layout.display;
        position(self.display_title, panel.row(10, 25));
        if panel.w < DISPLAY_COLUMNS_MIN {
            for (index, checkbox) in [self.shafi, self.overlay, self.fixed, self.tray_stop].into_iter().enumerate() {
                position(checkbox, panel.row(39 + index as i32 * 25, 24));
            }
        } else {
            let (shafi, overlay) = panel.row(39, 24).split((panel.w - 40) / 2);
            let (tray_stop, fixed) = panel.row(68, 24).split((panel.w - 40) / 2);
            position(self.shafi, shafi);
            position(self.overlay, overlay);
            position(self.tray_stop, tray_stop);
            position(self.fixed, fixed);
        }

        let footer = layout.footer;
        let (status, save) = Area { y: footer.y + 13, h: 40, ..footer }.split(footer.w - 148);
        position(self.status, status);
        position(self.save, save);
        InvalidateRect(self.host, null(), 0);
    }

    pub unsafe fn scroll_bar(&mut self, command: i32) {
        let line = self.scale.px(36);
        let page = self.client().bottom - line;
        let position = match command {
            SB_LINEUP => self.scroll - line,
            SB_LINEDOWN => self.scroll + line,
            SB_PAGEUP => self.scroll - page,
            SB_PAGEDOWN => self.scroll + page,
            SB_TOP => 0,
            SB_BOTTOM => i32::MAX,
            SB_THUMBPOSITION | SB_THUMBTRACK => {
                let mut info = SCROLLINFO {
                    cbSize: mem::size_of::<SCROLLINFO>() as u32, fMask: SIF_TRACKPOS, ..mem::zeroed()
                };
                GetScrollInfo(self.host, SB_VERT, &mut info);
                info.nTrackPos
            }
            _ => return,
        };
        self.scroll_to(position);
    }

    pub unsafe fn scroll_wheel(&mut self, delta: i32) {
        self.wheel_delta += delta;
        let steps = self.wheel_delta / 120;
        self.wheel_delta %= 120;
        if steps != 0 {
            self.scroll_to(self.scroll - self.scale.px(60) * steps);
        }
    }

    pub unsafe fn reveal_focus(&mut self, focus: HWND) {
        if focus.is_null() || IsChild(self.host, focus) == 0 {
            return;
        }
        let mut bounds: RECT = mem::zeroed();
        GetWindowRect(focus, &mut bounds);
        MapWindowPoints(null_mut(), self.host, (&mut bounds as *mut RECT).cast::<POINT>(), 2);
        let margin = self.scale.px(8);
        let bottom = self.client().bottom;
        if bounds.top < 0 {
            self.scroll_to(self.scroll + bounds.top - margin);
        } else if bounds.bottom > bottom {
            self.scroll_to(self.scroll + bounds.bottom - bottom + margin);
        }
    }

    pub unsafe fn paint(&self) {
        let mut paint = mem::zeroed();
        let dc = BeginPaint(self.host, &mut paint);
        if !dc.is_null() {
            let client = self.client();
            let layout = self.layout(client);
            FillRect(dc, &client, self.brushes[0]);
            FillRect(dc, &layout.header.rect(self.scale, self.scroll), self.brushes[2]);
            let brass_rule = Area { x: 0, y: HEADER_HEIGHT - 3, w: layout.header.w, h: 3 };
            super::fill(dc, brass_rule.rect(self.scale, self.scroll), BRASS);
            for card in [layout.location, layout.audio, layout.display] {
                let rect = card.rect(self.scale, self.scroll);
                rounded(dc, rect, self.scale.px(13), self.brushes[1], LINE);
            }
        }
        EndPaint(self.host, &paint);
    }

    pub unsafe fn control_color(&self, message: u32, dc: HDC, control: HWND) -> HBRUSH {
        let (fg, bg, brush) = if control == self.header[0] {
            (CREAM, FOREST, self.brushes[2])
        } else if control == self.header[1] {
            (CELADON, FOREST, self.brushes[2])
        } else if control == self.status {
            (MUTED, PAGE, self.brushes[0])
        } else if matches!(message, WM_CTLCOLOREDIT | WM_CTLCOLORLISTBOX) {
            (INK, INPUT, self.brushes[3])
        } else if [self.place, self.recording_label, self.reminder_label, self.volume_label, self.stop_hint].contains(&control) {
            (MUTED, SURFACE, self.brushes[1])
        } else {
            (INK, SURFACE, self.brushes[1])
        };
        SetTextColor(dc, fg);
        SetBkColor(dc, bg);
        brush
    }

    pub unsafe fn draw_button(&self, item: &DRAWITEMSTRUCT) -> bool {
        if item.CtlType != ODT_BUTTON {
            return false;
        }
        let primary = matches!(item.CtlID as u16, SAVE | USE_PLACE);
        let selected = item.itemState & ODS_SELECTED != 0;
        let (background, foreground, border) = match (primary, selected) {
            (true, true) => (FOREST_DARK, CREAM, FOREST_DARK),
            (true, false) => (ACCENT, CREAM, ACCENT),
            (false, true) => (CELADON, FOREST_DARK, ACCENT),
            (false, false) => (ACCENT_SOFT, FOREST_DARK, LINE),
        };
        let dc = item.hDC;
        let state = SaveDC(dc);
        FillRect(dc, &item.rcItem, if item.CtlID == u32::from(SAVE) { self.brushes[0] } else { self.brushes[1] });
        let brush = CreateSolidBrush(background);
        rounded(dc, item.rcItem, self.scale.px(8), brush, border);
        DeleteObject(brush);
        let mut rect = item.rcItem;
        InflateRect(&mut rect, -self.scale.px(6), 0);
        SelectObject(dc, self.fonts[2]);
        SetBkMode(dc, TRANSPARENT as i32);
        SetTextColor(dc, if item.itemState & ODS_DISABLED != 0 { MUTED } else { foreground });
        DrawTextW(dc, wide(&text(item.hwndItem)).as_ptr(), -1, &mut rect,
            DT_CENTER | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        if item.itemState & ODS_FOCUS != 0 {
            InflateRect(&mut rect, self.scale.px(2), -self.scale.px(4));
            DrawFocusRect(dc, &rect);
        }
        RestoreDC(dc, state);
        true
    }

    pub unsafe fn set_place(&self, place: Option<&Place>) {
        let place = place.map(Place::label).unwrap_or_else(|| "No location selected".into());
        set_text(self.place, &place);
    }

    pub unsafe fn set_settings(&self, settings: &Settings) {
        self.set_place(settings.place.as_ref());
        for (control, value) in [
            (self.shafi, matches!(settings.asr, Asr::Shafi)),
            (self.overlay, settings.overlay),
            (self.fixed, settings.fixed_opacity),
            (self.tray_stop, settings.stop_from_tray),
            (self.azan, settings.azan_enabled),
        ] {
            SendMessageW(control, BM_SETCHECK, value as usize, 0);
        }
        self.select_recording(settings.recording(false));
        SendMessageW(self.reminder, CB_SETCURSEL, settings.reminder.index(), 0);
        set_text(self.volume, &settings.volume.to_string());
    }

    pub unsafe fn read_settings(&self, place: Option<Place>) -> Result<Settings, &'static str> {
        let checked = |control| SendMessageW(control, BM_GETCHECK, 0, 0) == 1;
        Ok(Settings {
            place,
            asr: if checked(self.shafi) { Asr::Shafi } else { Asr::Hanafi },
            overlay: checked(self.overlay),
            fixed_opacity: checked(self.fixed),
            stop_from_tray: checked(self.tray_stop),
            azan_enabled: checked(self.azan),
            volume: self.read_volume()?,
            recording: Some(self.recording()),
            reminder: Reminder::OPTIONS[selection(self.reminder).unwrap_or(0)].0,
        })
    }

    pub unsafe fn read_volume(&self) -> Result<u8, &'static str> {
        text(self.volume).trim().parse::<u8>().ok().filter(|value| *value <= 100)
            .ok_or("Enter a volume from 0 to 100.")
    }

    pub unsafe fn select_recording(&self, recording: Recording) {
        SendMessageW(self.recording, CB_SETCURSEL, recording.index(), 0);
    }

    pub unsafe fn recording(&self) -> Recording {
        Recording::OPTIONS[selection(self.recording).unwrap_or(0)].0
    }

    pub unsafe fn set_preview(&self, playing: bool) {
        set_text(self.preview, if playing { "Stop preview" } else { "Preview audio" });
        InvalidateRect(self.preview, null(), 0);
    }

    pub unsafe fn set_results(&self, places: &[Place]) {
        SendMessageW(self.results, LB_RESETCONTENT, 0, 0);
        for place in places {
            SendMessageW(self.results, LB_ADDSTRING, 0, wide(&place.label()).as_ptr() as LPARAM);
        }
        if !places.is_empty() {
            SendMessageW(self.results, LB_SETCURSEL, 0, 0);
        }
    }

    pub unsafe fn selected_result(&self) -> Option<usize> {
        usize::try_from(SendMessageW(self.results, LB_GETCURSEL, 0, 0)).ok()
    }
}

impl Drop for Controls {
    fn drop(&mut self) {
        unsafe {
            for font in self.fonts {
                DeleteObject(font);
            }
            for brush in self.brushes {
                DeleteObject(brush);
            }
        }
    }
}

unsafe fn selection(control: HWND) -> Option<usize> {
    usize::try_from(SendMessageW(control, CB_GETCURSEL, 0, 0)).ok()
}

unsafe fn rounded(dc: HDC, rect: RECT, diameter: i32, brush: HBRUSH, border: COLORREF) {
    let pen = CreatePen(PS_SOLID, 1, border);
    let previous_brush = SelectObject(dc, brush);
    let previous_pen = SelectObject(dc, pen);
    RoundRect(dc, rect.left, rect.top, rect.right, rect.bottom, diameter, diameter);
    SelectObject(dc, previous_brush);
    SelectObject(dc, previous_pen);
    DeleteObject(pen);
}
