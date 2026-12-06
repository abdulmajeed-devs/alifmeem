use crate::model::{self, Day, Month, Place};
use chrono::{NaiveDate, Utc};
use serde::{de::DeserializeOwned, Deserialize};
use std::{env, io::Read, time::Duration};
use url::Url;

const PUBLIC_API: &str = "https://alifmeem.net";

#[derive(Clone)]
pub struct Api {
    origin: Url,
    agent: ureq::Agent,
}

#[derive(Deserialize)]
struct MonthResponse {
    place: Place,
    timezone: String,
    days: Vec<Day>,
}

impl Api {
    pub fn new() -> Self {
        let local_origin = env::var("ALIFMEEM_DESKTOP_API")
            .ok()
            .and_then(|value| Url::parse(&value).ok())
            .filter(|url| {
                url.scheme() == "http"
                    && matches!(url.host_str(), Some("127.0.0.1" | "localhost" | "[::1]"))
                    && url.username().is_empty()
                    && url.password().is_none()
            });
        let origin = local_origin.unwrap_or_else(|| Url::parse(PUBLIC_API).expect("valid public origin"));
        let agent = ureq::AgentBuilder::new()
            .timeout(Duration::from_secs(12))
            .redirects(0)
            .user_agent(concat!("AlifMeemDesktop/", env!("CARGO_PKG_VERSION")))
            .build();
        Self { origin, agent }
    }

    pub fn storage_folder(&self) -> &'static str {
        if self.origin.scheme() == "https" { "Desktop" } else { "Desktop-Local" }
    }

    pub fn search(&self, query: &str) -> Result<Vec<Place>, String> {
        self.get("/api/search", &[("q", query)])
    }

    pub fn nearest(&self, latitude: f64, longitude: f64) -> Result<Place, String> {
        if !(23.0..=38.0).contains(&latitude) || !(60.0..=78.0).contains(&longitude) {
            return Err("Automatic lookup covers Pakistan. Search for a city instead.".into());
        }
        self.get(
            "/api/nearest",
            &[("lat", &format!("{latitude:.4}")), ("lon", &format!("{longitude:.4}"))],
        )
    }

    pub fn month(&self, place_id: u32, month: NaiveDate) -> Result<Month, String> {
        let data: MonthResponse = self.get(
            "/api/month",
            &[("place", &place_id.to_string()), ("month", &model::month_key(month))],
        )?;
        if data.place.id != place_id || data.timezone != "Asia/Karachi" {
            return Err("The response did not match the selected place and time zone.".into());
        }
        Month::from_api(month, data.days, Utc::now())
    }

    fn get<T: DeserializeOwned>(&self, path: &str, params: &[(&str, &str)]) -> Result<T, String> {
        let mut url = self.origin.join(path).map_err(|_| "Invalid API address")?;
        url.query_pairs_mut().extend_pairs(params.iter().copied());
        let response = self
            .agent
            .get(url.as_str())
            .set("Accept", "application/json")
            .call()
            .map_err(|error| match error {
                ureq::Error::Status(status, _) => format!("Alif Meem returned HTTP {status}."),
                ureq::Error::Transport(_) => "Could not reach Alif Meem.".into(),
            })?;
        if response.status() != 200 {
            return Err(format!("Alif Meem returned HTTP {}.", response.status()));
        }
        serde_json::from_reader(response.into_reader().take(256 * 1024))
            .map_err(|_| "Alif Meem returned an unreadable response.".into())
    }
}
