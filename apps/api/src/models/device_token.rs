use laravel::model::{create, model};
use laravel::prelude::*;
use laravel::time::{Timestamp, ToSpan};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::models::User;

/// Length of a new plain-text token: 48 letters and digits, about 285 bits of randomness.
const TOKEN_LENGTH: usize = 48;

/// Web tokens live in `localStorage`, so they expire; native apps keep theirs in secure storage.
const WEB_TOKEN_DAYS: i64 = 30;

/// How stale `last_used_at` may get. Writing it on every request made each authenticated request
/// an UPDATE of the same row; once a minute is plenty for "used 5 minutes ago".
const LAST_USED_PRECISION_SECONDS: i64 = 60;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "snake_case")]
pub enum Platform {
    Ios,
    Android,
    Web,
}

/// A device signed in to an account. Only the SHA-256 hash of its token is stored.
#[model]
pub struct DeviceToken {
    pub id: u64,
    pub user_id: u64,
    pub name: String,
    pub platform: Platform,
    #[serde(skip)]
    pub token_hash: String,
    pub last_used_at: Option<Timestamp>,
    pub expires_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl DeviceToken {
    /// Signs a device in and returns it with the plain-text token, which is shown only this once.
    pub async fn issue(user: &User, name: &str, platform: Platform) -> laravel::Result<(Self, String)> {
        let token = laravel::str::random(TOKEN_LENGTH);
        let expires_at = (platform == Platform::Web).then(|| laravel::now().plus(WEB_TOKEN_DAYS.days()).timestamp());

        let device = create!(DeviceToken {
            user_id: user.id,
            name,
            platform,
            token_hash: hash(&token),
            expires_at,
        })
        .await?;

        Ok((device, token))
    }

    /// The live device a bearer token belongs to, if any.
    pub async fn find_by_token(token: &str) -> laravel::Result<Option<Self>> {
        let device = Self::first_where(Self::token_hash.eq(hash(token))).await?;

        Ok(device.filter(|device| !device.is_expired()))
    }

    /// Whether `last_used_at` is missing or older than [`LAST_USED_PRECISION_SECONDS`].
    pub fn needs_last_used_update(&self, now: Timestamp) -> bool {
        self.last_used_at
            .is_none_or(|used| now.as_second() - used.as_second() >= LAST_USED_PRECISION_SECONDS)
    }

    pub fn is_expired(&self) -> bool {
        self.expires_at
            .is_some_and(|expires_at| expires_at <= laravel::now().timestamp())
    }
}

fn hash(token: &str) -> String {
    hex::encode(Sha256::digest(token.as_bytes()))
}
