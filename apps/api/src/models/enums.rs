//! Enumerations stored in PostgreSQL enum columns and closed value sets used by the API.

crate::pg_enum! {
    pub enum UserStatus as "UserStatus" { Active => "ACTIVE", Disabled => "DISABLED", Pending => "PENDING" }
}

crate::pg_enum! {
    pub enum CourseStatus as "CourseStatus" { Draft => "DRAFT", Published => "PUBLISHED", Archived => "ARCHIVED" }
}

crate::pg_enum! {
    pub enum ProgressStatus as "ProgressStatus" {
        NotStarted => "NOT_STARTED",
        InProgress => "IN_PROGRESS",
        Completed => "COMPLETED",
    }
}

crate::pg_enum! {
    pub enum ExerciseType as "ExerciseType" {
        MultipleChoice => "MULTIPLE_CHOICE",
        FillBlank => "FILL_BLANK",
        OrderSentence => "ORDER_SENTENCE",
        Dictation => "DICTATION",
        Conversation => "CONVERSATION",
    }
}

crate::pg_enum! {
    pub enum LessonContentType as "LessonContentType" {
        Text => "TEXT",
        Image => "IMAGE",
        Video => "VIDEO",
        Audio => "AUDIO",
        File => "FILE",
        Embed => "EMBED",
        Callout => "CALLOUT",
        Divider => "DIVIDER",
    }
}

impl LessonContentType {
    /// Blocks that display a media asset and therefore need `assetUrl`.
    pub fn needs_asset(self) -> bool {
        matches!(self, Self::Image | Self::Video | Self::Audio | Self::File | Self::Embed)
    }

    /// Blocks that display text and therefore need a non-empty `body`.
    pub fn needs_body(self) -> bool {
        matches!(self, Self::Text | Self::Callout)
    }
}

crate::string_enum! {
    /// Codes of the roles seeded in the `Role` table.
    pub enum RoleCode { Student => "student", Teacher => "teacher", Admin => "admin" }
}
