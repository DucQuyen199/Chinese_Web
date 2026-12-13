//! Macros for closed string sets (`string_enum!`) and PostgreSQL enum columns (`pg_enum!`).

/// Declares an enum whose variants map to fixed string labels. The enum
/// serializes to its label and can be validated with [`crate::http::validation::Choice`].
#[macro_export]
macro_rules! string_enum {
    ($(#[$meta:meta])* $vis:vis enum $name:ident { $($variant:ident => $label:literal),+ $(,)? }) => {
        $(#[$meta])*
        #[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, serde::Serialize, serde::Deserialize)]
        $vis enum $name {
            $(#[serde(rename = $label)] $variant),+
        }

        #[allow(dead_code)]
        impl $name {
            pub const fn as_str(self) -> &'static str {
                match self { $(Self::$variant => $label),+ }
            }
        }

        impl $crate::http::validation::Choice for $name {
            const LABELS: &'static [&'static str] = &[$($label),+];
            fn parse(value: &str) -> Option<Self> {
                match value { $($label => Some(Self::$variant),)+ _ => None }
            }
        }

        impl std::fmt::Display for $name {
            fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                f.write_str(self.as_str())
            }
        }
    };
}

/// Declares a [`string_enum!`] backed by a PostgreSQL enum type.
///
/// Values are sent to PostgreSQL as text, so SQL that binds one must cast it,
/// for example `$1::"UserStatus"`. Reading the column needs no cast.
#[macro_export]
macro_rules! pg_enum {
    ($(#[$meta:meta])* $vis:vis enum $name:ident as $pg:literal { $($variant:ident => $label:literal),+ $(,)? }) => {
        $crate::string_enum! { $(#[$meta])* $vis enum $name { $($variant => $label),+ } }

        impl sqlx::Type<sqlx::Postgres> for $name {
            fn type_info() -> sqlx::postgres::PgTypeInfo {
                <&str as sqlx::Type<sqlx::Postgres>>::type_info()
            }

            fn compatible(ty: &sqlx::postgres::PgTypeInfo) -> bool {
                // sqlx reports mixed-case type names quoted (`"UserStatus"`).
                sqlx::TypeInfo::name(ty).trim_matches('"') == $pg
                    || <&str as sqlx::Type<sqlx::Postgres>>::compatible(ty)
            }
        }

        impl<'r> sqlx::Decode<'r, sqlx::Postgres> for $name {
            fn decode(value: sqlx::postgres::PgValueRef<'r>) -> Result<Self, sqlx::error::BoxDynError> {
                let text = <&str as sqlx::Decode<sqlx::Postgres>>::decode(value)?;
                <Self as $crate::http::validation::Choice>::parse(text)
                    .ok_or_else(|| format!("unknown {} value {text:?}", $pg).into())
            }
        }

        impl sqlx::Encode<'_, sqlx::Postgres> for $name {
            fn encode_by_ref(
                &self,
                buf: &mut sqlx::postgres::PgArgumentBuffer,
            ) -> Result<sqlx::encode::IsNull, sqlx::error::BoxDynError> {
                <&str as sqlx::Encode<sqlx::Postgres>>::encode_by_ref(&self.as_str(), buf)
            }
        }
    };
}
