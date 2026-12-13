//! Database rows. Each struct mirrors one table; column names are camelCase
//! (inherited from the Prisma schema) and so is the JSON the API returns.

pub mod course;
pub mod enums;
pub mod exercise;
pub mod gamification;
pub mod lesson;
pub mod notification;
pub mod progress;
pub mod user;
pub mod vocabulary;

pub use course::*;
pub use enums::*;
pub use exercise::*;
pub use gamification::*;
pub use lesson::*;
pub use notification::*;
pub use progress::*;
pub use user::*;
pub use vocabulary::*;
