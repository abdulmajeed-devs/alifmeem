use chrono::{DateTime, Datelike, Days, Months, NaiveDate, NaiveTime, TimeZone, Utc};
use chrono_tz::Asia::Karachi;
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::{
    collections::{BTreeMap, BTreeSet},
    env, fs, io,
    path::{Path, PathBuf},
};

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Place {
    pub id: u32,
    pub name: String,
    pub province: String,
}

impl Place {
    pub fn label(&self) -> String {
        format!("{}, {}", self.name, self.province)
    }
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Asr {
    Hanafi,
    Shafi,
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Recording {
    AzanRingtone,
    OsmanAzan,
    Custom,
}

impl Recording {
    pub const OPTIONS: [(Self, &'static str); 3] = [
        (Self::AzanRingtone, "Azan Ringtone"),
        (Self::OsmanAzan, "Osman Azan"),
        (Self::Custom, "Custom MP3"),
    ];

    pub fn index(self) -> usize {
        self as usize
    }

    fn bundled(self) -> Option<(&'static str, &'static [u8])> {
        match self {
            Self::AzanRingtone => Some(("azan-ringtone.mp3", include_bytes!(
                "../installer/audio/World Best Azan Ringtone Azan Ringtone New Islamic Ringtone New Naat Ringone AH Tones.mp3"
            ))),
            Self::OsmanAzan => Some(("osman-azan.mp3", include_bytes!(
                "../installer/audio/beautiful Azan Osman 😍😘😍osman ghazi best Azan.mp3"
            ))),
            Self::Custom => None,
        }
    }
}

#[derive(Clone, Copy, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Reminder {
    #[default]
    AtPrayer,
    FiveMinutesBefore,
    TenMinutesBefore,
    FifteenMinutesBefore,
}

impl Reminder {
    pub const OPTIONS: [(Self, &'static str); 4] = [
        (Self::AtPrayer, "At prayer time"),
        (Self::FiveMinutesBefore, "5 minutes before"),
        (Self::TenMinutesBefore, "10 minutes before"),
        (Self::FifteenMinutesBefore, "15 minutes before"),
    ];

    pub fn index(self) -> usize {
        self as usize
    }

    pub fn lead_minutes(self) -> i64 {
        self.index() as i64 * 5
    }
}

#[derive(Clone, Deserialize, Serialize)]
pub struct Settings {
    pub place: Option<Place>,
    pub asr: Asr,
    pub overlay: bool,
    pub fixed_opacity: bool,
    pub stop_from_tray: bool,
    pub volume: u8,
    pub azan_enabled: bool,
    #[serde(default)]
    pub recording: Option<Recording>,
    #[serde(default)]
    pub reminder: Reminder,
}

impl Settings {
    pub fn recording(&self, has_custom: bool) -> Recording {
        self.recording.unwrap_or(if has_custom { Recording::Custom } else { Recording::AzanRingtone })
    }
}

impl Default for Settings {
    fn default() -> Self {
        serde_json::from_str(include_str!("../data/default-settings.json"))
            .expect("valid bundled settings")
    }
}

pub struct Storage {
    root: PathBuf,
}

impl Storage {
    pub fn open(folder: &str) -> io::Result<Self> {
        let root = env::var_os("LOCALAPPDATA")
            .map(PathBuf::from)
            .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "LOCALAPPDATA is unavailable"))?
            .join("AlifMeem")
            .join(folder);
        fs::create_dir_all(&root)?;
        Ok(Self { root })
    }

    pub fn read<T: DeserializeOwned + Default>(&self, name: &str) -> T {
        fs::read(self.root.join(name))
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default()
    }

    pub fn write<T: Serialize>(&self, name: &str, value: &T) -> io::Result<()> {
        let target = self.root.join(name);
        let temporary = target.with_extension("tmp");
        let data = serde_json::to_vec_pretty(value).map_err(io::Error::other)?;
        fs::write(&temporary, data)?;
        fs::rename(temporary, target)
    }

    fn custom_audio_path(&self) -> PathBuf {
        self.root.join("azan.mp3")
    }

    pub fn has_custom_audio(&self) -> bool {
        self.custom_audio_path().is_file()
    }

    pub fn playback_path(&self, recording: Recording) -> io::Result<PathBuf> {
        let Some((file, bytes)) = recording.bundled() else {
            let path = self.custom_audio_path();
            return if path.is_file() {
                Ok(path)
            } else {
                Err(io::Error::new(io::ErrorKind::NotFound, "Choose a custom MP3 first."))
            };
        };
        let path = self.root.join(file);
        if !fs::metadata(&path).is_ok_and(|entry| entry.len() == bytes.len() as u64) {
            let temporary = path.with_extension("tmp");
            fs::write(&temporary, bytes)?;
            fs::rename(temporary, &path)?;
        }
        Ok(path)
    }

    pub fn import_audio(&self, source: &Path) -> io::Result<()> {
        let size = fs::metadata(source)?.len();
        if size == 0 || size > 40 * 1024 * 1024 {
            return Err(io::Error::new(io::ErrorKind::InvalidData, "Choose an MP3 under 40 MB."));
        }
        let target = self.custom_audio_path();
        let temporary = target.with_extension("tmp");
        fs::copy(source, &temporary)?;
        fs::rename(temporary, target)
    }
}

#[derive(Clone, Deserialize, Serialize)]
pub struct Day {
    pub date: NaiveDate,
    #[serde(deserialize_with = "parse_time", serialize_with = "format_time")]
    pub fajr: NaiveTime,
    #[serde(deserialize_with = "parse_time", serialize_with = "format_time")]
    pub dhuhr: NaiveTime,
    #[serde(rename = "asrHanafi", deserialize_with = "parse_time", serialize_with = "format_time")]
    pub asr_hanafi: NaiveTime,
    #[serde(rename = "asrShafi", deserialize_with = "parse_time", serialize_with = "format_time")]
    pub asr_shafi: NaiveTime,
    #[serde(deserialize_with = "parse_time", serialize_with = "format_time")]
    pub maghrib: NaiveTime,
    #[serde(deserialize_with = "parse_time", serialize_with = "format_time")]
    pub isha: NaiveTime,
}

fn parse_time<'de, D: serde::Deserializer<'de>>(deserializer: D) -> Result<NaiveTime, D::Error> {
    let text = String::deserialize(deserializer)?;
    NaiveTime::parse_from_str(&text, "%H:%M").map_err(serde::de::Error::custom)
}

fn format_time<S: serde::Serializer>(time: &NaiveTime, serializer: S) -> Result<S::Ok, S::Error> {
    serializer.serialize_str(&time.format("%H:%M").to_string())
}

impl Day {
    pub fn prayers(&self, asr: Asr) -> [(&'static str, NaiveTime); 5] {
        let asr_time = match asr {
            Asr::Hanafi => self.asr_hanafi,
            Asr::Shafi => self.asr_shafi,
        };
        [
            ("Fajr", self.fajr),
            ("Dhuhr", self.dhuhr),
            ("Asr", asr_time),
            ("Maghrib", self.maghrib),
            ("Isha", self.isha),
        ]
    }
}

#[derive(Deserialize, Serialize)]
pub struct Month {
    pub fetched_on: NaiveDate,
    pub days: BTreeMap<NaiveDate, Day>,
}

impl Month {
    pub fn from_api(month: NaiveDate, days: Vec<Day>, now: DateTime<Utc>) -> Result<Self, String> {
        let end = month.checked_add_months(Months::new(1)).ok_or("Invalid month")?;
        let count = (end - month).num_days() as usize;
        let entries: BTreeMap<_, _> = days.into_iter().map(|day| (day.date, day)).collect();
        if entries.len() != count || entries.keys().any(|date| *date < month || *date >= end) {
            return Err("Alif Meem returned an incomplete month.".into());
        }
        Ok(Self { fetched_on: pakistan_date(now), days: entries })
    }
}

#[derive(Default, Deserialize, Serialize)]
pub struct Cache {
    pub place_id: Option<u32>,
    pub months: BTreeMap<String, Month>,
}

impl Cache {
    pub fn select(&mut self, place_id: Option<u32>) {
        if self.place_id != place_id {
            *self = Self { place_id, months: BTreeMap::new() };
        }
    }

    pub fn day(&self, date: NaiveDate) -> Option<&Day> {
        self.months.get(&month_key(date))?.days.get(&date)
    }

    pub fn update(&mut self, key: String, month: Month, today: NaiveDate) {
        self.months.insert(key, month);
        let current = month_start(today);
        let previous = current.checked_sub_months(Months::new(1)).unwrap_or(current);
        let next = current.checked_add_months(Months::new(1)).unwrap_or(current);
        let range = month_key(previous)..=month_key(next);
        self.months.retain(|month, _| range.contains(month));
    }
}

#[derive(Clone)]
pub struct Prayer {
    pub name: &'static str,
    pub date: NaiveDate,
    pub at: DateTime<Utc>,
}

impl Prayer {
    pub fn key(&self) -> String {
        format!("{}/{}", self.date, self.name)
    }
}

pub type History = BTreeSet<String>;

pub fn pakistan_date(now: DateTime<Utc>) -> NaiveDate {
    now.with_timezone(&Karachi).date_naive()
}

pub fn month_start(date: NaiveDate) -> NaiveDate {
    date.with_day(1).expect("the first day of a valid month")
}

pub fn month_key(date: NaiveDate) -> String {
    date.format("%Y-%m").to_string()
}

pub fn wanted_months(today: NaiveDate) -> Vec<NaiveDate> {
    let current = month_start(today);
    let mut months = vec![current];
    if let Some(next) = current.checked_add_months(Months::new(1)) {
        if (next - today).num_days() <= 3 {
            months.push(next);
        }
    }
    months
}

pub fn next_prayer(cache: &Cache, asr: Asr, now: DateTime<Utc>) -> Option<Prayer> {
    let today = pakistan_date(now);
    for offset in 0..=1 {
        let date = today.checked_add_days(Days::new(offset))?;
        // Without today's times the app cannot know that today's last prayer has passed.
        let day = cache.day(date)?;
        if let Some(prayer) = day
            .prayers(asr)
            .into_iter()
            .filter_map(|(name, time)| {
                let at = Karachi.from_local_datetime(&date.and_time(time)).single()?.with_timezone(&Utc);
                (at > now).then_some(Prayer { name, date, at })
            })
            .min_by_key(|prayer| prayer.at)
        {
            return Some(prayer);
        }
    }
    None
}

pub fn opacity(seconds_left: i64, fixed: bool) -> u8 {
    if fixed {
        return 255;
    }
    let elapsed = 1800 - seconds_left.clamp(0, 1800);
    (64 + elapsed * (255 - 64) / 1800) as u8
}
