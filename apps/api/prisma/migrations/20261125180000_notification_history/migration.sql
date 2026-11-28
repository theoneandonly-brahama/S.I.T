-- A request can produce one notification per decision outcome. The earlier
-- one-to-one index made a second rejection fail with P2002.
DROP INDEX "VerificationNotification_requestId_key";
