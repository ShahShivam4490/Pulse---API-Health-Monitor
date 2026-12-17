
# 🚀 Pulse – API Health Monitor

**Pulse** is an API health monitoring application designed to track the availability, performance, and reliability of API endpoints. It automatically checks configured APIs, monitors response times, detects failures, and maintains uptime history to help developers identify issues quickly.

## 📌 Project Overview

In modern applications, APIs play an important role in communication between different services. If an API becomes unavailable or responds slowly, it can affect the entire application.

Pulse solves this problem by continuously monitoring API endpoints and providing useful insights into their health, response time, errors, and incidents.

## ✨ Key Features

- **API Monitoring:** Add and monitor multiple API endpoints.
- **Automated Health Checks:** Periodically check API availability.
- **Response Time Tracking:** Measure and monitor API response times.
- **Error Detection:** Identify failed requests and API errors.
- **Uptime History:** Maintain historical monitoring records.
- **Incident Management:** Track API failures and recovery events.
- **Dashboard:** View API health and monitoring statistics.
- **API Testing:** Includes test endpoints and request collections for testing different API scenarios.

## 🛠️ Technology Stack

- **Frontend:** Web-based client application
- **Backend:** Node.js
- **API Testing:** Postman
- **Version Control:** Git and GitHub

See the respective `package.json` files for the exact frameworks and dependencies used.

## ⚙️ How It Works

1. Users add their API endpoints to the monitoring system.
2. The system periodically sends requests to the configured endpoints.
3. It checks the response status and measures response time.
4. Failed or unhealthy responses are recorded.
5. Monitoring data is used to display uptime history, statistics, and incidents.

## 📂 Project Structure

```text
API_Monitor/
│
├── api-health-monitor/
│   ├── client/
│   │   └── Frontend application
│   │
│   └── server/
│       ├── src/
│       │   ├── models/
│       │   ├── routes/
│       │   ├── services/
│       │   └── utils/
│       │
│       ├── tests/
│       └── package.json
│
└── monitor-test-api/
    ├── docs/
    ├── postman/
    ├── scripts/
    ├── src/
    └── package.json
```

## 🚀 Installation and Setup

### Prerequisites

- Node.js
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/ShahShivam4490/Pulse---API-Health-Monitor.git
```

### 2. Navigate to the Project

```bash
cd Pulse---API-Health-Monitor
```

### 3. Install Backend Dependencies

```bash
cd API_Monitor/api-health-monitor/server
npm install
```

### 4. Configure Environment Variables

Create a `.env` file using the provided `.env.example`, if available.

Add the required configuration values.

**Important:** Never upload your `.env` file or expose API keys and credentials.

### 5. Install Frontend Dependencies

Open another terminal:

```bash
cd API_Monitor/api-health-monitor/client
npm install
```

### 6. Run the Application

Check the available scripts in the frontend and backend `package.json` files.

```bash
npm run
```

Run the appropriate development scripts in separate terminals.

## 🧪 API Testing

The `monitor-test-api` directory contains supporting API testing resources.

It includes test scenarios for:

- Healthy API responses
- Failed or unavailable APIs
- Slow API responses
- Timeout scenarios
- Different response behaviours

These scenarios help verify the monitoring system's ability to detect API health issues.

## 🔒 Security

- Keep API credentials and secrets in environment variables.
- Do not commit `.env` files.
- Monitor only authorized API endpoints.
- Follow safe request intervals and API usage policies.

## 🔮 Future Enhancements

- Real-time notifications for API failures.
- Email alerts for downtime and recovery.
- Advanced performance analytics.
- Custom monitoring intervals.
- Detailed incident reports.
- Improved monitoring dashboards.

## 👨‍💻 Author

**Shivam Shah**

GitHub: [@ShahShivam4490](https://github.com/ShahShivam4490)

## ⭐ Support

If you find this project useful, consider giving the repository a star!

**Repository:** [Pulse – API Health Monitor](https://github.com/ShahShivam4490/Pulse---API-Health-Monitor)
