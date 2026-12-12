//! Web pages rendered with Inertia + React (an experiment beside the offline-first Expo app).

pub mod accounts;
pub mod budgets;
pub mod devices;
pub mod home;
pub mod movements;
pub mod profile;
pub mod registrations;
pub mod sessions;

use laravel::auth::Authenticated;

use crate::models::User;

/// The signed-in user's id, for the ledger queries.
fn user_id(user: &Authenticated<User>) -> u64 {
    user.id
}
