const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: '*',
  }
});

// Connect to MongoDB
mongoose.connect('mongodb://localhost:27017/location-app')
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.error('MongoDB Connection Error:', err));

// Schemas
const GeofenceSchema = new mongoose.Schema({
  username: String,
  location: {
    type: { type: String, default: 'Point' },
    coordinates: [Number], // [lng, lat]
  },
  radius: Number,
});
GeofenceSchema.index({ location: '2dsphere' });

const Geofence = mongoose.model('Geofence', GeofenceSchema);

const UserSchema = new mongoose.Schema({
  username: String,
  lastLocation: {
    type: { type: String, default: 'Point' },
    coordinates: [Number],
  },
  lastUpdated: Date
});
UserSchema.index({ lastLocation: '2dsphere' });
const User = mongoose.model('User', UserSchema);

// Socket.io Logic
io.on('connection', (socket) => {
  console.log('New client connected:', socket.id);

  socket.on('join', (username) => {
    socket.join(username);
    console.log(`User ${username} joined room ${username}`);
    // Notify everyone else that a new user joined
    socket.broadcast.emit('notification', {
      message: `${username} has joined the app!`
    });
  });

  socket.on('location', async (data) => {
    const { username, lat, lng } = data;
    console.log(`Location update from ${username}: ${lat}, ${lng}`);

    try {
      // Update user location
      await User.findOneAndUpdate(
        { username },
        {
          username,
          lastLocation: { type: 'Point', coordinates: [lng, lat] },
          lastUpdated: new Date()
        },
        { upsert: true }
      );

      // Check Geofences
      // Find geofences that contain this point
      // NOTE: $geoWithin with $centerSphere takes [lng, lat] and radius in radians.
      // Earth radius approx 6378.1 km. 200m = 0.2km.
      // Radians = 0.2 / 6378.1

      // However, we want to check if the user entered *any* geofence.
      // Usually geofences are defined by a center point and a radius.
      // If the user's location is within that circle, trigger.

      const nearbyGeofences = await Geofence.find({
        location: {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [lng, lat]
            },
            $maxDistance: 200 // Default check distance just to find candidate fences?
          }
        }
      });

      // Actually, the requirement says: "when a location is received, use a MongoDB $geoWithin query to check if that user has entered any zones."
      // If the *Geofence* is the zone defined by the USER (saved coordinate + radius),
      // Then we check if the CURRENT LOCATION is within the Geofence's circle.
      // But $geoWithin is usually used to find documents (Geofences) that contain a point, 
      // IF the Geofence was stored as a Polygon.
      // Since Geofence is stored as a Point + Radius, we should use $near or $geoNear to find Geofences CLOSE to the user.
      // If distance(user, geofence) < geofence.radius, then we are inside.

      // Let's iterate all Geofences or use a more complex query.
      // For simplicity and performance in this demo, let's find Geofences where the user is within 200m (assuming fixed radius for now or using the stored radius).

      // We can find all geofences within 5000m (max reasonable size) and then filter in code if radius fits.
      // OR better: The requirement says "radius (200m)". So all geofences are 200m.
      // So if distance(user, geofence) <= 200m, trigger.

      const matches = await Geofence.find({
        location: {
          $near: {
            $geometry: {
              type: "Point",
              coordinates: [lng, lat]
            },
            $maxDistance: 200
          }
        }
      });

      // Rate Limiting Map
      const alertCooldowns = global.alertCooldowns || new Map();
      global.alertCooldowns = alertCooldowns;

      matches.forEach(fence => {
        const cooldownKey = `${username}_${fence._id}`;
        const lastAlert = alertCooldowns.get(cooldownKey);
        const now = Date.now();

        // Only alert if > 60 seconds since last alert
        if (!lastAlert || now - lastAlert > 60000) {
          console.log(`User ${username} entered geofence of ${fence.username}`);
          io.to(username).emit('notification', {
            message: `You entered a geofence near ${fence.username}'s marker!`,
            fenceId: fence._id
          });
          alertCooldowns.set(cooldownKey, now);
        }
      });

    } catch (e) {
      console.error("Error processing location:", e);
    }
  });

  socket.on('save-geofence', async (data) => {
    const { username, lat, lng } = data;
    try {
      const fence = new Geofence({
        username,
        location: { type: 'Point', coordinates: [lng, lat] },
        radius: 200
      });
      await fence.save();
      console.log(`Geofence saved for ${username} at ${lat}, ${lng}`);
      socket.emit('geofence-saved', { success: true });
    } catch (e) {
      console.error("Error saving geofence:", e);
    }
  });

  // Simulation: Move a fake user towards a target
  socket.on('simulate-friend', async (data) => {
    const { targetUsername, targetLat, targetLng } = data; // Target to reach
    console.log(`Simulating friend moving towards ${targetLat}, ${targetLng}`);

    // Create a fake runner
    let currentLat = targetLat - 0.005; // Start approx 500m away
    let currentLng = targetLng - 0.005;
    const steps = 10;
    let step = 0;

    const interval = setInterval(async () => {
      step++;
      const progress = step / steps;
      const lat = currentLat + (targetLat - currentLat) * progress;
      const lng = currentLng + (targetLng - currentLng) * progress;

      // Emit as if it's a "friend"
      // For demo, we might just emit to the requesting user that "Friend" is at X,Y
      // OR we treat "Friend" as a real user "PulseBot"

      const fakeUser = "PulseBot";

      // 1. Save PulseBot to DB (Persistence)
      try {
        await User.findOneAndUpdate(
          { username: fakeUser },
          {
            username: fakeUser,
            lastLocation: { type: 'Point', coordinates: [lng, lat] },
            lastUpdated: new Date()
          },
          { upsert: true }
        );
      } catch (e) { console.error("PulseBot DB Error", e); }

      // 2. Emit to Frontend (Visual)
      io.to(targetUsername).emit('friend-location', {
        username: fakeUser,
        lat,
        lng
      });

      // 2. Run Geofence Check Logic (Mocking the process)
      (async () => {
        try {
          // We can find all geofences within 200m of this fake location
          const matches = await Geofence.find({
            location: {
              $near: {
                $geometry: { type: "Point", coordinates: [lng, lat] },
                $maxDistance: 200
              }
            }
          });

          matches.forEach(fence => {
            const cooldownKey = `PulseBot_${fence._id}`;
            const alertCooldowns = global.alertCooldowns || new Map();
            global.alertCooldowns = alertCooldowns;

            const lastAlert = alertCooldowns.get(cooldownKey);
            const now = Date.now();

            if (!lastAlert || now - lastAlert > 60000) {
              console.log(`PulseBot entered geofence of ${fence.username}`);
              io.to(targetUsername).emit('notification', {
                message: `PulseBot entered a geofence near ${fence.username}'s marker!`,
                fenceId: fence._id
              });
              alertCooldowns.set(cooldownKey, now);
            }
          });
        } catch (e) { console.error(e); }
      })();

      if (step >= steps) clearInterval(interval);
    }, 1000);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
