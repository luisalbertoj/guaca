//! Accounts and the devices signed in to them.

pub mod devices;
pub mod profile;
pub mod registrations;
pub mod sessions;

use laravel::time::Timestamp;
use serde::Serialize;

use crate::models::{DeviceToken, Platform, User};

pub const WRONG_CREDENTIALS: &str = "El correo o la contraseña no coinciden";

#[derive(Debug, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct UserResource {
    #[cfg_attr(test, ts(type = "number"))]
    pub id: u64,
    pub name: String,
    pub email: String,
}

impl From<&User> for UserResource {
    fn from(user: &User) -> Self {
        Self {
            id: user.id,
            name: user.name.clone(),
            email: user.email.clone(),
        }
    }
}

#[derive(Debug, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct DeviceResource {
    #[cfg_attr(test, ts(type = "number"))]
    pub id: u64,
    pub name: String,
    pub platform: Platform,
}

impl From<&DeviceToken> for DeviceResource {
    fn from(device: &DeviceToken) -> Self {
        Self {
            id: device.id,
            name: device.name.clone(),
            platform: device.platform,
        }
    }
}

/// The answer to a registration or a login. `token` is shown only this once.
#[derive(Debug, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct AuthResponse {
    pub token: String,
    pub user: UserResource,
    pub device: DeviceResource,
}

impl AuthResponse {
    pub fn new(token: String, user: &User, device: &DeviceToken) -> Self {
        Self {
            token,
            user: user.into(),
            device: device.into(),
        }
    }
}

#[derive(Debug, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct ProfileResponse {
    pub user: UserResource,
    pub device: DeviceResource,
}

#[derive(Debug, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct DeviceSummary {
    #[cfg_attr(test, ts(type = "number"))]
    pub id: u64,
    pub name: String,
    pub platform: Platform,
    #[cfg_attr(test, ts(type = "string | null"))]
    pub last_used_at: Option<Timestamp>,
    #[cfg_attr(test, ts(type = "string"))]
    pub created_at: Timestamp,
    /// Whether this is the device making the request.
    pub current: bool,
}

impl DeviceSummary {
    /// `current` is the id of the device making the request, if it is one.
    pub fn new(device: DeviceToken, current: Option<u64>) -> Self {
        Self {
            current: Some(device.id) == current,
            id: device.id,
            name: device.name,
            platform: device.platform,
            last_used_at: device.last_used_at,
            created_at: device.created_at,
        }
    }
}

#[derive(Debug, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct DevicesResponse {
    pub devices: Vec<DeviceSummary>,
}

/// The body of a `401` from login.
#[derive(Debug, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct ErrorMessage {
    pub message: String,
}
