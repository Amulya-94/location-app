# Real-Time Location & Geofencing App

A full-stack application for real-time location tracking and geofencing alerts, built with **React Native (Expo)** and **Node.js**.

## 🚀 Features

*   **Real-Time Tracking**: Visualize user location updates instantly on a map.
*   **Geofencing**: Create 200m circular zones by long-pressing on the map.
*   **Alerts**: Receive Push Notifications when entering a geofenced zone.
*   **Simulation Mode**: "Simulate Friend" feature creates a bot ("PulseBot") that walks towards you to test alerts without moving.
*   **Persistent Data**: Users and Geofences are stored in MongoDB.
*   **Background Sync**: App continues to track location even in the background (Android).

## 🛠 Tech Stack

*   **Frontend**: React Native (Expo SDK 54), `react-native-maps`, `socket.io-client`, `expo-notifications`.
*   **Backend**: Node.js, Express, Socket.io.
*   **Database**: MongoDB (Geospatial Queries).

## ⚙️ Prerequisites

*   Node.js (v18+)
*   MongoDB (Running locally on default port 27017)
*   Expo Go app (on physical Android/iOS device)

## 📦 Installation & Setup

### 1. Backend (Server)

1.  Navigate to the server directory:
    ```bash
    cd server
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Start the server:
    ```bash
    node index.js
    ```
    *Server runs on Port 3000.*

### 2. Frontend (Mobile)

1.  Navigate to the mobile directory:
    ```bash
    cd mobile
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  **Important**: Update the API URL in `App.js`.
    Open `App.js` and change `SOCKET_URL` to your computer's LAN IP address:
    ```javascript
    const SOCKET_URL = 'http://192.168.X.X:3000';
    ```
4.  Start the app:
    ```bash
    npx expo start --tunnel
    ```
5.  Scan the QR code with **Expo Go** on your phone.

## 📱 How to Use

1.  **Login**: Enter a username (e.g., "Amulya").
2.  **Save Zone**: Long-press anywhere on the map to save a geofence.
3.  **Simulate**: Tap "Simulate Friend". A green pin (PulseBot) will appear and move towards your location.
4.  **Alerts**: When PulseBot enters the zone you saved, you will receive a Push Notification.

## ⚠️ Troubleshooting

*   **"Network Error" / Can't Connect**: Ensure your phone and PC are on the same Wi-Fi, and you are using the correct LAN IP in `App.js`.
*   **Green Pin not showing**: Try zooming in. The map auto-focuses on the friend when simulation starts.
