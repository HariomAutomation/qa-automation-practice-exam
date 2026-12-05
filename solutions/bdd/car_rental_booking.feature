Feature: DriveFlow Car Rental Booking & Fare Integrity (BEG-P-06 / INT-P-02)
  As a QA Automation Engineer verifying the DriveFlow checkout engine
  I want to validate vehicle availability, promo code math (BUG-204), and boundary inputs
  So that pricing and booking persistence remain accurate across UI and API layers.

  Background:
    Given the DriveFlow practice sandbox is seeded and healthy at "/api/health"
    And policy "POL-PROMO-02" applies SAVE10 only to the base rental fare

  Scenario Outline: Data-driven valid and boundary car rental fare calculation
    Given vehicle "<vehicleId>" is available at daily rate <dailyRate> INR
    When customer "<customerName>" books for <days> days with insurance "<insurance>" and promo "<promo>"
    Then the booking response status should be 201
    And the calculated total fare should be "<expectedTotal>"
    And a matching CAPTURED row should exist in "rental_payments"

    Examples:
      | vehicleId    | dailyRate | customerName | days | insurance | promo    | expectedTotal |
      | veh-sedan-01 | 2200      | Priya Nair   | 5    | true      | SAVE10   | Rs. 11,650    |
      | veh-sedan-01 | 2200      | Aarav Sharma | 3    | true      | SAVE10   | Rs. 6,990     |
      | veh-ev-03    | 2800      | Neha Verma   | 2    | false     |          | Rs. 5,600     |
      | veh-suv-02   | 3600      | Rohan Gupta  | 4    | true      |  save10  | Rs. 14,360    |
      | veh-sedan-01 | 2200      | Karan Mehta  | 1    | false     |          | Rs. 2,200     |
      | veh-sedan-01 | 2200      | Meera Iyer   | 30   | true      | SAVE10   | Rs. 69,900    |

  Scenario: Reject booking for a vehicle under maintenance
    Given vehicle "veh-maint-04" has available flag 0
    When a user attempts to select "veh-maint-04" in the UI
    Then the "select-veh-maint-04" button should be disabled
    And submitting POST "/api/bookings" for "veh-maint-04" should return HTTP 409

  Scenario Outline: Reject invalid rental duration or blank customer name
    When customer "<customerName>" submits POST "/api/bookings" for "veh-sedan-01" for <days> days
    Then the API should return HTTP 400

    Examples:
      | customerName | days |
      | Rahul Joshi  | 0    |
      | Rahul Joshi  | 31   |
      |              | 2    |
