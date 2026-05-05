# DOTE Admission Portal 2.0

![Build Status](https://img.shields.io/badge/build-passing-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)
![Version](https://img.shields.io/badge/version-2.0.0-orange)
![Platform](https://img.shields.io/badge/platform-Linux%20%7C%20Windows%20%7C%20macOS-lightgrey)

---

## 📖 Overview

The **DOTE Admission Portal 2.0** is an enterprise-grade, full-stack ERP system designed for the **Directorate of Technical Education (DOTE), Government of Tamil Nadu**. It streamlines the single-window admission process for Government and Aided Polytechnic Colleges across the state.

### 🚩 Problem Statement
Manual admission processes are prone to errors, lack real-time tracking, and create massive logistical burdens for both students and administrators during the peak admission season.

### ✅ Solution
A centralized, secure, and high-performance digital platform that automates student registration, application processing, merit list generation, and college allotment.

*   **Real-world Importance**: Facilitates higher education access for 100,000+ students annually.
*   **Target Users**: Secondary school students (First Year), ITI/HSC students (Lateral Entry), College Administrators, and DOTE Officials.

---

## 🧠 System Architecture

### 📊 Architecture Diagram

```mermaid
graph TD
    User((Student/Admin)) -->|HTTPS| Nginx[Nginx Reverse Proxy]
    Nginx -->|Static Assets| Frontend[React Single Page App]
    Nginx -->|API Requests| Backend[Node.js Express Server]
    Backend -->|JWT Auth| Middleware[Security Layer]
    Middleware -->|Queries| MySQL[(MySQL 8.0 Database)]
    Backend -->|Storage| FS[Local Uploads System]
    
    subgraph "Docker Production Environment"
        Nginx
        Frontend
        Backend
        MySQL
    end

    subgraph "DevOps Pipeline"
        GitHub[GitHub Repo] -->|Webhook| DeployHook[Webhook Listener]
        DeployHook -->|Trigger| Bash[Deploy Script]
        Bash -->|Docker Compose| Nginx
    end
```

### 🏗️ Explanation
*   **Request Lifecycle**: Every request enters via Nginx on port 443 (SSL). Nginx serves the React build for UI routes and proxies `/api` calls to the Express server.
*   **Decoupled Design**: The frontend is built as a static production bundle, ensuring sub-second load times. The backend is a stateless REST API.
*   **Scaling Strategy**: The architecture is containerized, allowing for horizontal scaling of the `server` and `client` services behind the Nginx load balancer as traffic increases during admission deadlines.

---

## 🔄 Application Flow

### 📌 Flowchart

```mermaid
flowchart TD
    A[Start] --> B{Authenticated?}
    B -- No --> C[Landing Page/Register]
    C --> D[Initial Registration]
    D --> E[Email/Mobile OTP Verify]
    E --> F[Login]
    B -- Yes --> G[Dashboard]
    G --> H[Fill Personal Details]
    H --> I[Upload Documents]
    I --> J[Select College Preferences]
    J --> K[Submit Application]
    K --> L[Generate PDF Report]
    L --> M[End]
```

---

## 🔁 Sequence Diagram

```mermaid
sequenceDiagram
    participant S as Student
    participant F as Frontend (React)
    participant B as Backend (Node.js)
    participant D as Database (MySQL)

    S->>F: Enter Login Credentials
    F->>B: POST /api/auth/login
    B->>D: SELECT * FROM user_master
    D-->>B: User Record
    B->>B: Verify Password (Bcrypt)
    B-->>F: Signed JWT + User Data
    F->>S: Redirect to Dashboard
    S->>F: View Application
    F->>B: GET /api/student/application
    B->>D: JOIN student_master + marks
    D-->>B: Application Record
    B-->>F: JSON Data
    F-->>S: Render UI
```

---

## 🧩 Module Breakdown

### 👤 User Roles
*   **Student**: Register, fill personal/academic data, upload photos/documents, choose colleges.
*   **College Admin**: Verify student applications allotted to their institution, generate reports.
*   **DOTE Admin**: Master data management (Districts, Communities, Religions, Colleges), system auditing, and global analytics.

### 🛠️ Core Modules
*   **Authentication**: Secure JWT-based auth with HttpOnly cookies and role-based access control (RBAC).
*   **Master Data**: Centralized registry of 480+ institutions and geographical metadata.
*   **Mark Management**: Categorized logic for SSLC, HSC, and ITI qualification marks calculation.
*   **Reporting**: Dynamic PDF generation for student application forms.

---

## ✨ Features

*   **⚡ High Performance**: 95+ Lighthouse score due to optimized Nginx delivery and Gzip compression.
*   **🔐 Hardened Security**: SSL by Let's Encrypt, CORS whitelisting, and protection against XSS/Clickjacking.
*   **📄 PDF Automation**: Instant generation of official admission reports.
*   **📸 Document Management**: Robust local storage system for student photos and academic certificates.
*   **🔄 CI/CD Pipeline**: fully automated "Push-to-Deploy" workflow integrated with GitHub Webhooks.

---

## 🧰 Tech Stack

### Frontend
| Tech | Role | 
| :--- | :--- |
| **React 18** | UI Library for building interactive interfaces. |
| **Vite** | Next-gen build tool for blazing-fast development and optimized production bundles. |
| **Tailwind CSS** | Utility-first CSS framework for modern, responsive styling. |
| **Lucide React** | Premium icon library for intuitive UI navigation. |

### Backend
| Tech | Role |
| :--- | :--- |
| **Node.js** | High-performance, event-driven runtime environment. |
| **Express.js** | Minimalist framework for building the RESTful API. |
| **MySQL 8.0** | Relational database for structured student and institution data. |
| **JWT** | Standard for secure data exchange and session management. |

### DevOps
| Tech | Role |
| :--- | :--- |
| **Docker** | Containerization for consistent environments across Dev/Prod. |
| **Nginx** | Reverse proxy, SSL termination, and static asset server. |
| **PM2** | Process manager for persistent webhook listening and auto-restart. |

---

## 📂 Project Structure (Optimized)

```bash
DOTE_2.0/
├── client/                 # Frontend (React + Vite)
│   ├── src/
│   │   ├── assets/         # Static assets (Logos, Icons)
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Full page views
│   │   └── utils/          # API & Date helpers
│   └── nginx.conf          # Hardened Nginx configuration
├── server/                 # Backend (Node.js Express)
│   ├── config/             # DB & Auth configurations
│   ├── controllers/        # Business logic & Route handlers
│   ├── middleware/         # Security & Role verification
│   ├── uploads/            # Persistent storage for images/docs
│   └── server.js           # Main entry point
├── docker-compose.yml      # Multi-container orchestration
├── deploy.sh               # Automated deployment script
└── webhook.js              # GitHub Webhook listener
```

---

## ⚙️ Installation & Setup

### 🖥️ System Requirements
*   **Docker** & **Docker Compose**
*   **Node.js v20+** (for local development)
*   **MySQL 8.0**

### 🔧 Step-by-Step Setup

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/adminsearchfirst/dote-application-software.git
    cd dote-application-software
    ```

2.  **Environment Configuration**:
    Create a `.env` file in the `server/` directory:
    ```env
    PORT=5000
    DB_HOST=db
    DB_USER=dote_user
    DB_PASS=dote_password
    DB_NAME=admission_dote
    JWT_SECRET=your_super_secret_key
    NODE_ENV=production
    ```

3.  **Run with Docker**:
    ```bash
    docker compose up -d --build
    ```

4.  **Database Migration**:
    Import the SQL schema found in `db_dump.sql` (if provided) into the running container:
    ```bash
    docker exec -i dote_db mysql -u dote_user -pdote_password admission_dote < db_dump.sql
    ```

---

## 🚀 DevOps & Deployment

### ⚙️ Deployment Diagram

```mermaid
graph LR
    Dev[Developer] -->|git push| GH[GitHub]
    GH -->|Webhook| WebH[Webhook Listener]
    WebH -->|Exec| DS[deploy.sh]
    DS -->|git pull| Local[Local Repo]
    DS -->|Rebuild| DC[Docker Compose]
    DC -->|Live| Site[https://tnpoly.in]
```

### CI/CD Implementation
The project features a custom-built CI/CD pipeline using **Node.js** and **PM2**.
*   **Webhook Listener**: Runs on port 9001, listening for `push` events from GitHub. Monitor results at `https://tnpoly.in/last-deploy`.
*   **Security**: Verifies GitHub's `sha256` signature and uses constant-time comparison.
*   **Hardened Sync**: The `deploy.sh` script uses `git fetch` and `git reset --hard` to ensure the server stays perfectly in sync with the repository, even if local files are accidentally modified on the server.
*   **Zero-Downtime Rebuilds**: Handles image rebuilding and container recreation automatically.

---

## 🗄️ Database Design

### 📊 ER Diagram

```mermaid
erDiagram
    STUDENT_MASTER ||--o{ MARK_DETAILS : has
    STUDENT_MASTER }|--|| INSTITUTION_MASTER : "allotted_to"
    USER_MASTER ||--|| STUDENT_MASTER : "links_to"
    COMMUNITY_MASTER ||--o{ STUDENT_MASTER : categorizes
    DISTRICT_MASTER ||--o{ INSTITUTION_MASTER : "located_in"
```

---

## 📸 Screenshots

| Landing Page | Application Form |
| :---: | :---: |
| ![Landing Page](https://via.placeholder.com/400x250?text=Landing+Page) | ![Application Form](https://via.placeholder.com/400x250?text=Application+Form) |

| Admin Dashboard | PDF Report |
| :---: | :---: |
| ![Admin](https://via.placeholder.com/400x250?text=Admin+Dashboard) | ![PDF](https://via.placeholder.com/400x250?text=PDF+Report) |

---

## 🧹 Project Optimization Report

### ✅ Improvements Made
*   **Hardened Nginx**: Added SSL termination and security headers.
*   **Database Isolation**: Moved DB into a Docker network for internal-only access.
*   **Image Assets**: Fixed broken logo paths by switching to proper Vite asset imports.
*   **Refactored Auth**: Added DB connection retry logic to handle race conditions during startup.

### 🔮 Future Roadmap
*   **Cloud Storage**: Migrate from local file storage to AWS S3.
*   **Payment Gateway**: Integrate TNeGA payment API for application fees.
*   **SMS Integration**: Real-time status updates via Twilio/MSG91.

---

## 📜 License
This project is licensed under the **MIT License**. Created by **Omega InfoTech** for the Directorate of Technical Education.
