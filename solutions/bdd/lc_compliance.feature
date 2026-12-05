Feature: Federal Bank Letter of Credit Lifecycle & KYC Compliance (INT-P-04 / ADV-P-05)
  As a QA Automation Engineer auditing trade finance workflows
  I want to verify LC state transitions, integer minor-unit amendments, and KYC gates
  So that unverified or settled instruments cannot bypass regulatory controls.

  Background:
    Given the QA Automation Engineer has obtained a Bearer token from POST "/api/auth/token"

  Scenario: Block approval of an unverified Letter of Credit (KYC gate)
    Given Letter of Credit "LC-2026-002" is in status "UNDER_VERIFICATION" with kyc_verified = 0
    When an authenticated user requests transition to "APPROVED"
    Then the API should return HTTP 409 with message containing "KYC verification required"
    And the status of "LC-2026-002" in "lc_applications" remains "UNDER_VERIFICATION"

  Scenario: Create, amend, approve, and settle a KYC-verified Letter of Credit
    When I create a new LC for "IndoSteel Exports" with currency "EUR", amountMinor 3200000, and kycVerified true
    Then the response status should be 201
    When I amend the LC amount to 3450000 minor units with reason "Port handling surcharge adjustment"
    Then the LC status becomes "AMENDED" and version increments to 2
    And a corresponding row is recorded in "lc_amendments"
    When I transition the LC to "APPROVED" and then to "SETTLED"
    Then the LC status becomes "SETTLED"
    And "lc_audit_logs" records every state transition in chronological order

  Scenario Outline: Reject illegal state machine transitions or settled amendments
    Given Letter of Credit "<lcId>" is in status "<currentStatus>"
    When an authenticated user requests transition to "<targetStatus>"
    Then the API should return HTTP 409

    Examples:
      | lcId        | currentStatus | targetStatus |
      | LC-2026-001 | SUBMITTED     | SETTLED      |
      | LC-2026-004 | SETTLED       | APPROVED     |
