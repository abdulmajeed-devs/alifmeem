mod settings;

pub use settings::Controls;

use std::{ffi::OsString, mem, os::windows::ffi::OsStringExt, path::PathBuf, ptr::null_mut};
use windows_sys::Win32::{
    Foundation::{COLORREF, HINSTANCE, HWND, POINT, RECT},
    Graphics::Gdi::*,
    UI::{
        Controls::Dialogs::{GetOpenFileNameW, OPENFILENAMEW, OFN_FILEMUSTEXIST, OFN_NOCHANGEDIR, OFN_PATHMUSTEXIST},
        Shell::{Shell_NotifyIconW, NIF_ICON, NIF_MESSAGE, NIF_TIP, NIM_ADD, NIM_DELETE, NOTIFYICONDATAW},
        WindowsAndMessaging::*,
    },
};

pub const HOST_CLASS: &str = "AlifMeemDesktop.Settings";
pub const OVERLAY_CLASS: &str = "AlifMeemDesktop.Overlay";
pub const TRAY_MESSAGE: u32 = WM_APP + 1;
pub const SHOW_MESSAGE: u32 = WM_APP + 2;

pub const SEARCH: u16 = 101;
pub const DETECT: u16 = 102;
pub const USE_PLACE: u16 = 103;
pub const ADD_AUDIO: u16 = 104;
pub const PREVIEW: u16 = 105;
pub const SAVE: u16 = 106;
pub const REFRESH: u16 = 107;
pub const OPEN: u16 = 108;
pub const STOP: u16 = 109;
pub const EXIT: u16 = 110;
pub const RESULTS: u16 = 111;

pub const HOST_STYLE: u32 = WS_OVERLAPPEDWINDOW | WS_VSCROLL | WS_CLIPCHILDREN;
pub const OVERLAY_STYLE: u32 = WS_EX_TOPMOST | WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW;

const FOREST: COLORREF = rgb(22, 62, 50);
const FOREST_DARK: COLORREF = rgb(16, 46, 34);
const BRASS: COLORREF = rgb(217, 189, 134);
const CREAM: COLORREF = rgb(255, 250, 240);
const CELADON: COLORREF = rgb(217, 229, 218);

pub fn wide(value: &str) -> Vec<u16> {
    value.encode_utf16().chain([0]).collect()
}

#[derive(Clone, Copy)]
pub struct Scale(i32);

impl Scale {
    pub unsafe fn system() -> Self {
        let dc = GetDC(null_mut());
        if dc.is_null() {
            return Self(96);
        }
        let dpi = GetDeviceCaps(dc, LOGPIXELSX as i32);
        ReleaseDC(null_mut(), dc);
        Self(dpi.max(96))
    }

    fn px(self, length: i32) -> i32 {
        (length * self.0 + 48) / 96
    }

    fn rect(self, x: i32, y: i32, width: i32, height: i32) -> RECT {
        RECT { left: self.px(x), top: self.px(y), right: self.px(x + width), bottom: self.px(y + height) }
    }
}

pub unsafe fn register(instance: HINSTANCE, name: &str, procedure: WNDPROC, settings: bool) -> bool {
    let class_name = wide(name);
    let class = WNDCLASSW {
        lpfnWndProc: procedure,
        hInstance: instance,
        lpszClassName: class_name.as_ptr(),
        hCursor: LoadCursorW(null_mut(), IDC_ARROW),
        hIcon: LoadIconW(null_mut(), IDI_APPLICATION),
        hbrBackground: if settings { GetSysColorBrush(COLOR_WINDOW) } else { null_mut() },
        ..mem::zeroed()
    };
    RegisterClassW(&class) != 0
}

pub unsafe fn create(instance: HINSTANCE, scale: Scale) -> Result<(HWND, HWND), &'static str> {
    let mut bounds = scale.rect(0, 0, 844, 554);
    AdjustWindowRectEx(&mut bounds, HOST_STYLE, 0, 0);
    let mut work = mem::zeroed::<RECT>();
    SystemParametersInfoW(SPI_GETWORKAREA, 0, (&mut work as *mut RECT).cast(), 0);
    let width = (bounds.right - bounds.left).min((work.right - work.left).max(scale.px(440)));
    let height = (bounds.bottom - bounds.top).min((work.bottom - work.top).max(scale.px(320)));
    let host = CreateWindowExW(
        0, wide(HOST_CLASS).as_ptr(), wide("Alif Meem · Prayer countdown").as_ptr(), HOST_STYLE,
        CW_USEDEFAULT, CW_USEDEFAULT, width, height,
        null_mut(), null_mut(), instance, null_mut(),
    );
    if host.is_null() {
        return Err("Could not create the settings window.");
    }
    let overlay = CreateWindowExW(
        OVERLAY_STYLE, wide(OVERLAY_CLASS).as_ptr(), wide("Next prayer").as_ptr(), WS_POPUP,
        0, 0, scale.px(334), scale.px(112), null_mut(), null_mut(), instance, null_mut(),
    );
    if overlay.is_null() {
        DestroyWindow(host);
        return Err("Could not create the countdown overlay.");
    }
    Ok((host, overlay))
}

pub unsafe fn constrain_window(scale: Scale, limits: &mut MINMAXINFO) {
    let mut bounds = scale.rect(0, 0, 416, 320);
    AdjustWindowRectEx(&mut bounds, HOST_STYLE, 0, 0);
    limits.ptMinTrackSize.x = bounds.right - bounds.left;
    limits.ptMinTrackSize.y = bounds.bottom - bounds.top;
}

pub unsafe fn place_overlay(overlay: HWND, scale: Scale) {
    let mut area = mem::zeroed::<RECT>();
    if SystemParametersInfoW(SPI_GETWORKAREA, 0, (&mut area as *mut RECT).cast(), 0) != 0 {
        SetWindowPos(
            overlay, HWND_TOPMOST,
            (area.right - scale.px(350)).max(area.left),
            (area.bottom - scale.px(128)).max(area.top),
            0, 0, SWP_NOSIZE | SWP_NOACTIVATE,
        );
    }
}

pub unsafe fn set_text(hwnd: HWND, value: &str) {
    SetWindowTextW(hwnd, wide(value).as_ptr());
}

pub unsafe fn text(hwnd: HWND) -> String {
    let mut buffer = vec![0; GetWindowTextLengthW(hwnd).max(0) as usize + 1];
    let length = GetWindowTextW(hwnd, buffer.as_mut_ptr(), buffer.len() as i32);
    String::from_utf16_lossy(&buffer[..length.max(0) as usize])
}

pub unsafe fn choose_audio(host: HWND) -> Option<PathBuf> {
    let mut buffer = vec![0u16; 32_768];
    let filter = wide("MP3 audio (*.mp3)\0*.mp3\0");
    let title = wide("Choose your Azan recording");
    let mut dialog = OPENFILENAMEW {
        lStructSize: mem::size_of::<OPENFILENAMEW>() as u32,
        hwndOwner: host,
        lpstrFilter: filter.as_ptr(),
        lpstrFile: buffer.as_mut_ptr(),
        nMaxFile: buffer.len() as u32,
        lpstrTitle: title.as_ptr(),
        Flags: OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR,
        ..mem::zeroed()
    };
    if GetOpenFileNameW(&mut dialog) == 0 {
        return None;
    }
    let end = buffer.iter().position(|unit| *unit == 0)?;
    Some(OsString::from_wide(&buffer[..end]).into())
}

pub unsafe fn tray(host: HWND, add: bool) -> bool {
    let mut icon: NOTIFYICONDATAW = mem::zeroed();
    icon.cbSize = mem::size_of::<NOTIFYICONDATAW>() as u32;
    icon.hWnd = host;
    icon.uID = 1;
    icon.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP;
    icon.uCallbackMessage = TRAY_MESSAGE;
    icon.hIcon = LoadIconW(null_mut(), IDI_APPLICATION);
    let name = wide("Alif Meem prayer countdown");
    icon.szTip[..name.len()].copy_from_slice(&name);
    Shell_NotifyIconW(if add { NIM_ADD } else { NIM_DELETE }, &icon) != 0
}

pub unsafe fn tray_menu(host: HWND, can_stop: bool) -> u16 {
    let menu = CreatePopupMenu();
    if menu.is_null() {
        return 0;
    }
    for (id, name) in [(OPEN, "Alif Meem settings"), (REFRESH, "Refresh prayer schedule")] {
        AppendMenuW(menu, MF_STRING, usize::from(id), wide(name).as_ptr());
    }
    if can_stop {
        AppendMenuW(menu, MF_STRING, usize::from(STOP), wide("Stop Azan").as_ptr());
    }
    AppendMenuW(menu, MF_SEPARATOR, 0, std::ptr::null());
    AppendMenuW(menu, MF_STRING, usize::from(EXIT), wide("Exit").as_ptr());
    let mut position: POINT = mem::zeroed();
    GetCursorPos(&mut position);
    SetForegroundWindow(host);
    let selected = TrackPopupMenu(menu, TPM_RETURNCMD | TPM_RIGHTBUTTON, position.x, position.y, 0, host, std::ptr::null()) as u16;
    DestroyMenu(menu);
    PostMessageW(host, WM_NULL, 0, 0);
    selected
}

#[derive(Default, PartialEq)]
pub struct Card {
    pub headline: String,
    pub value: String,
    pub detail: String,
}

pub unsafe fn paint(hwnd: HWND, scale: Scale, card: &Card) {
    let mut paint: PAINTSTRUCT = mem::zeroed();
    let dc = BeginPaint(hwnd, &mut paint);
    if !dc.is_null() {
        let mut bounds: RECT = mem::zeroed();
        GetClientRect(hwnd, &mut bounds);
        fill(dc, bounds, FOREST_DARK);
        fill(dc, scale.rect(0, 0, 4, 112), BRASS);
        SetBkMode(dc, TRANSPARENT as i32);
        draw(dc, scale, 15, 600, BRASS, [17, 11, 300, 21], &card.headline);
        draw(dc, scale, 31, 600, CREAM, [17, 34, 300, 39], &card.value);
        draw(dc, scale, 14, 400, CELADON, [17, 79, 300, 20], &card.detail);
    }
    EndPaint(hwnd, &paint);
}

const fn rgb(red: u32, green: u32, blue: u32) -> COLORREF {
    red | (green << 8) | (blue << 16)
}

unsafe fn fill(dc: HDC, rect: RECT, color: COLORREF) {
    let brush = CreateSolidBrush(color);
    FillRect(dc, &rect, brush);
    DeleteObject(brush);
}

unsafe fn font(scale: Scale, size: i32, weight: i32) -> HFONT {
    typeface(scale, size, weight, "Segoe UI")
}

unsafe fn typeface(scale: Scale, size: i32, weight: i32, face: &str) -> HFONT {
    CreateFontW(-scale.px(size), 0, 0, 0, weight, 0, 0, 0, 1, 0, 0, 5, 0, wide(face).as_ptr())
}

unsafe fn draw(dc: HDC, scale: Scale, size: i32, weight: i32, color: COLORREF, rect: [i32; 4], value: &str) {
    let [x, y, width, height] = rect;
    let mut bounds = scale.rect(x, y, width, height);
    let font = font(scale, size, weight);
    let previous = SelectObject(dc, font);
    SetTextColor(dc, color);
    DrawTextW(dc, wide(value).as_ptr(), -1, &mut bounds, DT_NOPREFIX | DT_SINGLELINE | DT_VCENTER | DT_END_ELLIPSIS);
    SelectObject(dc, previous);
    DeleteObject(font);
}
