# CareSync - Hospital Appointment Scheduling System
### Complete Setup & Software Installation Guide

This guide is prepared to help you or anyone you share this project with install the necessary software (prerequisites) and run the CareSync application successfully from scratch.

---

## 📁 What is in this Folder?
If you are preparing to share this project, you should zip the contents of this folder. The structure is:
*   **`Project Code/`**: Contains the Node.js backend (`server.js`, `db.js`, routes) and the frontend web pages (`public/` directory).
*   **`README.md`**: This instruction file.
*   **`setup_guide.txt`**: Additional brief instructions.

---

## 🛠️ Required Software Installation

To run the application, two primary software programs must be installed on your computer: **Node.js** and **MySQL Server**.

### 1. Install Node.js (JavaScript Runtime Environment)
Node.js is required to execute the backend JavaScript code.
1.  **Download**: Go to the official download page: [https://nodejs.org/](https://nodejs.org/)
2.  **Version**: Choose the **LTS (Long Term Support)** version (version 18, 20, or newer).
3.  **Installation**:
    *   Open the downloaded installer (e.g., `.msi` for Windows, `.pkg` for macOS).
    *   Click **Next** through the setup wizard.
    *   **Crucial Step**: Ensure the option to **"Add to PATH"** is checked (this allows you to run `node` and `npm` commands in your terminal/command prompt).
    *   Finish the installation.
4.  **Verify Installation**:
    *   Open your Command Prompt (Windows) or Terminal (macOS/Linux).
    *   Run the command: `node -v`
    *   It should print the version number (e.g., `v20.11.0`). If it does, Node.js is installed correctly!

### 2. Install MySQL Server (Database)
MySQL is required to store user accounts, doctor profiles, schedules, and clinical logs.
1.  **Download**: Go to [https://dev.mysql.com/downloads/installer/](https://dev.mysql.com/downloads/installer/) (for Windows) or search for "MySQL Community Server" for your OS.
2.  **Installation Configuration**:
    *   Run the installer and choose **Developer Default** or **Server Only**.
    *   During the **Accounts and Roles** step, you will be prompted to set a **MySQL Root Password**.
    *   **Recommendation**: Set the root password to **`admin`** to match the application's default settings. If you use a different password, write it down—you will need to update the configuration file in the project.
    *   Finish the installer and make sure MySQL runs as a background service (usually starts automatically on Port `3306`).
3.  **Verify Database Status**:
    *   Open "MySQL Command Line Client" (installed alongside the server) or run `mysql -u root -p` in your terminal.
    *   Enter your root password. If you can log in, MySQL is running successfully!

---

## 🚀 Step-by-Step Guide to Run CareSync

Once the prerequisites are installed, follow these steps to start the application:

### Step 1: Unzip/Extract the Files
If you received this project in a ZIP file:
*   Extract the ZIP folder onto your computer (e.g., onto your Desktop or Documents folder).
*   Open the extracted directory. You will see the `Project Code` folder.

### Step 2: Configure Environment Variables
Inside the `Project Code` folder, locate the file named **`.env`**. 
Open it with any text editor (like Notepad or VS Code) to review the database settings:
```env
PORT=8080
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASS=admin
DB_NAME=hospitaldb
JWT_SECRET=9a6140f7b0e12d4534f3b7d159a418d18d45155f9a6140f7b0e12d4534f3b7d1
JWT_EXPIRY=24h
```
*   **Note**: If you chose a password other than `admin` during your MySQL installation, change `DB_PASS=admin` to match your custom password (e.g., `DB_PASS=your_password`).

### Step 3: Install Project Dependencies
1.  Open your **Command Prompt** (on Windows) or **Terminal** (on macOS).
2.  Navigate to the `Project Code` folder using the `cd` command.
    *   *Example (Windows)*: `cd C:\Users\Username\Desktop\CareSync\Project Code`
    *   *Example (macOS)*: `cd /Users/Username/Desktop/CareSync/Project Code`
3.  Run the installation command to download all backend packages:
    ```bash
    npm install
    ```
    *(Wait a few seconds for Node.js to download packages like Express and MySQL connectors)*.

### Step 4: Run the Application
In the same terminal window, start the server:
```bash
npm run start
```
Upon launching, the program automatically:
1.  Connects to MySQL.
2.  Creates the database `hospitaldb` if it doesn't exist.
3.  Initializes all required tables (`users`, `patients`, `doctors`, `appointments`, etc.).
4.  Seeds the database with default administrator accounts, doctors, and sample appointments slots.

You should see output similar to this:
```text
Connecting to MySQL database...
Database pool initialized.
Database tables verified/created successfully.
================================================================================
                    CARESYNC BACKEND RUNNING IN NODE.JS                         
================================================================================
Server started successfully on port 8080
Access the application at: http://localhost:8080/
================================================================================
```

### Step 5: Access the Web Application
Open your web browser (Chrome, Edge, Firefox, Safari) and go to:
👉 **[http://localhost:8080/](http://localhost:8080/)**

---

## 🔐 Seeded Accounts for Testing

The system automatically initializes these demo accounts so you can test all features immediately:

| Role | Username | Password | Notes & Features to Try |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin` | `admin123` | Can create doctors, manage departments, view audit logs, and browse the Chart.js visual dashboard statistics. |
| **Doctor** | `doctor1` | `doctor123` | Dr. John Doe (Cardiology). Can set availability slots, view patient histories, and log consultation notes. |
| **Doctor** | `doctor2` | `doctor123` | Dr. Jane Smith (Pediatrics). |
| **Patient** | *Register a new profile* | *Set your own* | You can click **Register** on the homepage to create a custom patient profile, search doctors, book appointments, reschedule, or cancel slots. |

---

## 🔍 Troubleshooting

### Error: "Port 8080 was already in use"
This occurs if another program (like another web server) is using Port 8080.
1.  Open `Project Code/.env` in a text editor and change `PORT=8080` to another number, e.g., `PORT=8085`.
2.  Open `Project Code/public/js/api.js` in a text editor and change the first line:
    `const API_BASE = (window.location.port === "8085") ? "" : "http://localhost:8085";`
3.  Restart the server and open `http://localhost:8085/`.

### Error: "Access denied for user 'root'@'localhost'"
This means the username or password specified in `Project Code/.env` is incorrect.
*   Verify your MySQL root password.
*   Update `DB_PASS` in your `.env` file to match it and restart the server.
