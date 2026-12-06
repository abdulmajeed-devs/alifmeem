use std::{
    path::Path,
    sync::mpsc::{self, Receiver},
};
use url::Url;
use windows::{
    core::{HSTRING, IInspectable, Interface},
    Devices::Geolocation::{GeolocationAccessStatus, Geolocator, Geoposition},
    Foundation::{AsyncStatus, IAsyncOperation, TimeSpan, TypedEventHandler, Uri},
    Media::{
        Core::MediaSource,
        Playback::{IMediaPlaybackSource, MediaPlayer, MediaPlayerFailedEventArgs},
    },
    Win32::System::WinRT::{RoInitialize, RoUninitialize, RO_INIT_SINGLETHREADED},
};

pub struct Runtime;

impl Runtime {
    pub fn enter() -> windows::core::Result<Self> {
        unsafe { RoInitialize(RO_INIT_SINGLETHREADED)? };
        Ok(Self)
    }
}

impl Drop for Runtime {
    fn drop(&mut self) {
        unsafe { RoUninitialize() };
    }
}

pub enum Location {
    Permission(IAsyncOperation<GeolocationAccessStatus>),
    Reading(Geolocator, IAsyncOperation<Geoposition>),
}

pub enum LocationStep {
    Pending(Location),
    Found(f64, f64),
}

impl Location {
    pub fn request() -> windows::core::Result<Self> {
        Ok(Self::Permission(Geolocator::RequestAccessAsync()?))
    }

    pub fn cancel(self) {
        match self {
            Self::Permission(operation) => { let _ = operation.Cancel(); }
            Self::Reading(_, operation) => { let _ = operation.Cancel(); }
        }
    }

    pub fn advance(self) -> Result<LocationStep, String> {
        let unavailable = |_| "Windows could not determine your location. Search for a city instead.".to_string();
        match self {
            Self::Permission(operation) => {
                if operation.Status().map_err(unavailable)? == AsyncStatus::Started {
                    return Ok(LocationStep::Pending(Self::Permission(operation)));
                }
                if operation.GetResults().map_err(unavailable)? != GeolocationAccessStatus::Allowed {
                    return Err("Location permission is off. Search manually or enable Location in Windows Settings.".into());
                }
                let locator = Geolocator::new().map_err(unavailable)?;
                let position = locator.GetGeopositionAsyncWithAgeAndTimeout(
                    TimeSpan { Duration: 60 * 10_000_000 },
                    TimeSpan { Duration: 12 * 10_000_000 },
                ).map_err(unavailable)?;
                Ok(LocationStep::Pending(Self::Reading(locator, position)))
            }
            Self::Reading(locator, operation) => {
                if operation.Status().map_err(unavailable)? == AsyncStatus::Started {
                    return Ok(LocationStep::Pending(Self::Reading(locator, operation)));
                }
                let point = operation.GetResults()
                    .and_then(|position| position.Coordinate())
                    .and_then(|coordinate| coordinate.Point())
                    .and_then(|point| point.Position())
                    .map_err(unavailable)?;
                Ok(LocationStep::Found(point.Latitude, point.Longitude))
            }
        }
    }
}

pub struct Audio {
    player: MediaPlayer,
    outcome: Receiver<bool>,
    pub preview: bool,
    pub prayer: Option<&'static str>,
}

impl Audio {
    pub fn start(path: &Path, volume: u8, prayer: Option<&'static str>) -> Result<Self, String> {
        let uri = Url::from_file_path(path).map_err(|_| "The Azan file path is invalid.")?;
        let result = (|| -> windows::core::Result<_> {
            let uri = Uri::CreateUri(&HSTRING::from(uri.as_str()))?;
            let source = MediaSource::CreateFromUri(&uri)?.cast::<IMediaPlaybackSource>()?;
            let player = MediaPlayer::new()?;
            let (sender, outcome) = mpsc::channel();
            let finished = sender.clone();
            player.MediaEnded(&TypedEventHandler::<MediaPlayer, IInspectable>::new(move |_, _| {
                let _ = finished.send(true);
                Ok(())
            }))?;
            player.MediaFailed(&TypedEventHandler::<MediaPlayer, MediaPlayerFailedEventArgs>::new(move |_, _| {
                let _ = sender.send(false);
                Ok(())
            }))?;
            player.CommandManager()?.SetIsEnabled(false)?;
            player.SetVolume(f64::from(volume.min(100)) / 100.0)?;
            player.SetSource(&source)?;
            player.Play()?;
            Ok(Self { player, outcome, preview: prayer.is_none(), prayer })
        })();
        result.map_err(|_| "Windows could not play this Azan MP3.".into())
    }

    pub fn completed(&self) -> Option<bool> {
        self.outcome.try_recv().ok()
    }
}

impl Drop for Audio {
    fn drop(&mut self) {
        let _ = self.player.Pause();
        let _ = self.player.Close();
    }
}
