# Application Status SMS Guides

This document explains the automated SMS notification system for tracking student application progress in the DOTE Admission Portal.

## 🚀 Overview
The system automatically notifies students via SMS whenever their application status changes. This is integrated with the **SMSMessenger API** using DLT-approved transactional templates.

## 🏗️ 1. Database Logging
All outgoing notifications are logged in the `sms_logs` table for audit and troubleshooting.

```sql
CREATE TABLE sms_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mobile VARCHAR(15),
  message TEXT,
  status VARCHAR(20),       -- FAILED, PENDING, SUCCESS
  response TEXT,            -- API JSON response
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## 🔒 2. DLT Template Mapping
The system maps application statuses to specific DLT Template IDs as per regulatory requirements.

| Status | Template Name | DLT Template ID | Message Content |
| :--- | :--- | :--- | :--- |
| **SUCCESS** | Application Status Successful | `1707174168705109853` | Dear {name}, your application for TNPOLY ADMISSION is successfully submitted- TNPOLY |
| **PENDING** | Application status (Pending) | `1707174168701009924` | Dear {name}, your application for TNPOLY ADMISSION is pending- TNPOLY |
| **FAILED** | Application status (Failed) | `1707174168696721152` | Dear {name}, your application for TNPOLY ADMISSION is failed. Please try again- TNPOLY |

---

## 📡 3. Automation Logic

### Trigger Points
1.  **Student Submission**:
    - **Trigger**: When a student clicks "Submit Application" and payment is verified.
    - **Action**: Sends **SUCCESS** SMS.
2.  **College Review**:
    - **Trigger**: When a college official updates the application status in the dashboard.
    - **Mappings**:
        - `Approved` → **SUCCESS**
        - `Pending` → **PENDING**
        - `Rejected` → **FAILED**

---

## 🛠️ 4. Technical Implementation

### `sendApplicationStatusSMS(mobile, name, status)`
This core function in `server/services/sms.service.js` handles:
- Template selection based on status.
- Name variable replacement.
- API communication via Axios.
- Database logging of the transaction.

### Non-Blocking Design
The SMS trigger is implemented as a "Fire and Forget" asynchronous call. This ensures that the user's interface remains fast and responsive, as the application update doesn't wait for the SMS gateway to respond.

---

## 🔧 Maintenance
To view recent notifications or troubleshoot delivery issues, query the logs:
```sql
SELECT * FROM sms_logs ORDER BY created_at DESC LIMIT 50;
```

---
*Developed for Directorate of Technical Education, Tamil Nadu.*
