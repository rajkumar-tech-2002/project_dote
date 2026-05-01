# OTP Integration Guide (Enterprise Edition)

This document outlines the implementation of the high-security mobile OTP-based password reset system for the DOTE Admission Portal.

## 🚀 Overview
The system provides a production-grade 3-step mobile verification process, replacing the email-based flow with industry-standard security practices.

## 🛠️ Tech Stack
- **Backend**: Node.js (v22), Express, MySQL
- **SMS API**: SMSMessenger.in
- **Frontend**: React (Vite), Axios, TailwindCSS

---

## 🏗️ 1. Database Schema
A highly optimized table manages the OTP lifecycle and security attempts.

```sql
CREATE TABLE password_reset_otp (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mobile VARCHAR(15),
  otp VARCHAR(6),
  attempts INT DEFAULT 0,          -- Tracks failed verification attempts
  expiry_time DATETIME,            -- 5-minute validity
  is_verified BOOLEAN DEFAULT FALSE,
  is_used BOOLEAN DEFAULT FALSE,   -- Prevents replay attacks
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mobile_created (mobile, created_at) -- Performance optimization
);
```

---

## 🔒 2. Enterprise Security Rules
The system enforces 8 critical security layers:

| Layer | Rule | Impact |
| :--- | :--- | :--- |
| **1. Cooldown** | 60 Seconds | Throttles rapid-fire OTP requests. |
| **2. Hourly Limit** | Max 3 OTPs | Limits per-user costs and potential spam. |
| **3. Daily Limit** | Max 5 OTPs | Prevents long-term enumeration/brute-force. |
| **4. Verification** | 3 Attempts | OTP is invalidated after 3 incorrect entries. |
| **5. Anti-Enumeration**| Generic Response | Does not reveal if a mobile number is registered. |
| **6. Single Active** | Invalidate Old | Only the most recently issued OTP is valid. |
| **7. Atomic Flow** | SMS-First | OTP is only saved to DB if SMS delivery starts successfully. |
| **8. Replay Protection**| `is_used` Flag | Prevents reuse of a verified OTP. |

---

## 📡 3. API Architecture

### `POST /api/auth/student/send-otp`
- **Logic**: Checks cooldown -> Checks limits -> Sends SMS -> Invalidates old codes -> Saves new OTP.
- **Payload**: `{ "mobile": "9876543210" }`
- **Response**: Always `200 OK` with generic message to prevent user tracking.

### `POST /api/auth/student/verify-otp`
- **Logic**: Validates record -> Checks attempts -> Increments attempts on failure.
- **Payload**: `{ "mobile": "9876543210", "otp": "123456" }`

### `POST /api/auth/student/reset-password-otp`
- **Logic**: Verifies `is_verified && !is_used` -> Hashes password -> Updates Master -> Marks OTP `is_used`.
- **Payload**: `{ "mobile", "otp", "newPassword", "confirmPassword" }`

---

## 🧹 4. Automated Maintenance
A background worker in `server.js` runs every hour to purge expired and used records, keeping the database lean and performant.

```javascript
// Security Cleanup Job
setInterval(async () => {
  await db.query('DELETE FROM password_reset_otp WHERE expiry_time < NOW() OR is_used = TRUE');
}, 3600000);
```

---

## 🔧 Installation
1.  **Dependency**: `npm install axios`
2.  **DLT Setup**: Template `OTP to regenerate your TNPOLY login password is {#var#}` (ID: `1707174168715378417`)
3.  **Database**: Ensure the index and `is_used` column are added.

---
*Developed for Directorate of Technical Education, Tamil Nadu.*
