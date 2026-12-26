//! Why a connection ended. The pilot gets a fixed word in the close frame, the log gets
//! one line, and the metrics count each reason. None of them repeats what a client sent.
use super::*;
use axum::extract::ws::{CloseFrame, close_code};
use std::fmt;

/// How long a pilot has to answer a close frame before the socket is dropped.
pub(super) const PARTING: Duration = Duration::from_millis(500);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum End {
    /// The client closed the connection itself.
    Left,
    /// The connection broke.
    Lost,
    /// No join in time, or something else instead of one.
    NoJoin,
    BadGrant,
    Incompatible,
    Malformed,
    /// No acknowledgment in time, or too much waiting for one.
    Slow,
    /// More messages of one kind in a second than the protocol allows.
    Flood,
    /// The writer's queue is full.
    Busy,
    /// The writer took too long to answer.
    Late,
    /// The same pilot joined again.
    Replaced,
    /// The pilot entered a region with another clock, which this client can't follow. It
    /// can join again at once.
    Moved,
    Stopping,
    /// A fault of this server.
    Internal,
}
impl End {
    pub(super) const ALL: [Self; 14] = [
        Self::Left,
        Self::Lost,
        Self::NoJoin,
        Self::BadGrant,
        Self::Incompatible,
        Self::Malformed,
        Self::Slow,
        Self::Flood,
        Self::Busy,
        Self::Late,
        Self::Replaced,
        Self::Moved,
        Self::Stopping,
        Self::Internal,
    ];
    pub(super) fn name(self) -> &'static str {
        match self {
            Self::Left => "left",
            Self::Lost => "lost",
            Self::NoJoin => "no_join",
            Self::BadGrant => "bad_grant",
            Self::Incompatible => "incompatible",
            Self::Malformed => "malformed",
            Self::Slow => "slow",
            Self::Flood => "flood",
            Self::Busy => "busy",
            Self::Late => "late",
            Self::Replaced => "replaced",
            Self::Moved => "moved",
            Self::Stopping => "stopping",
            Self::Internal => "internal",
        }
    }
    /// The reason carried by an error, if the code that failed gave one.
    pub(super) fn of(error: &anyhow::Error) -> Self {
        error.downcast_ref().copied().unwrap_or(Self::Internal)
    }
    /// What to tell the other side. Nothing if it is already gone. A client that has not
    /// shown a grant always hears the same, so it cannot learn how its attempt failed.
    pub(super) fn frame(self, joined: bool) -> Option<CloseFrame> {
        if matches!(self, Self::Left | Self::Lost) {
            return None;
        }
        let (code, reason) = match self {
            _ if !joined => (close_code::POLICY, "refused"),
            Self::Stopping => (close_code::AWAY, self.name()),
            Self::Slow | Self::Busy | Self::Late | Self::Moved => (close_code::AGAIN, self.name()),
            Self::Internal => (close_code::ERROR, self.name()),
            _ => (close_code::POLICY, self.name()),
        };
        Some(CloseFrame {
            code,
            reason: reason.into(),
        })
    }
}
impl fmt::Display for End {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.name())
    }
}
impl std::error::Error for End {}

/// A receive error is either a broken connection or a frame that breaks the protocol.
pub(super) fn broken(error: axum::Error) -> End {
    let mut cause: Option<&(dyn std::error::Error + 'static)> = Some(&error);
    while let Some(e) = cause {
        // The WebSocket library calls a connection that just ends a protocol error.
        if e.is::<std::io::Error>() || e.to_string().contains("without closing handshake") {
            return End::Lost;
        }
        cause = e.source();
    }
    End::Malformed
}
