const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const authRoutes = require('./routes/auth');
const slotsRoutes = require('./routes/slots');
const reservationsRoutes = require('./routes/reservations');
const db = require('./db');

const app = express();
const server = http.createServer(app);

// Enable CORS for our client port (often Vite runs on 5173 or local double-clicks on null origins)
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS']
}));

app.use(express.json());

// Set up Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Cache socket io instance globally on express app configuration context
app.set('io', io);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: "ONLINE", timestamp: new Date(), scope: "RSU_CENTRAL_CLOUD" });
});

// Bind routers
app.use('/api/auth', authRoutes);
app.use('/api/slots', slotsRoutes);
app.use('/api/reservations', reservationsRoutes);

// Socket.io handshake and event logging
io.on('connection', (socket) => {
  console.log(`[SOCKET_CONNECT] Vehicle/Operator linked. Session: ${socket.id}`);
  
  // Custom packet broadcast event listeners
  socket.on('join_rsu_room', (rsuId) => {
    socket.join(rsuId);
    console.log(`[ROOM_JOIN] Socket ${socket.id} joined room: ${rsuId}`);
  });

  socket.on('disconnect', () => {
    console.log(`[SOCKET_DISCONNECT] Session severed: ${socket.id}`);
  });
});

// Periodic background slot state simulation (simulates moving city flow)
// Randomly frees up an occupied slots or occupies an available one every 40 seconds to showcase live socket integration on dashboard
setInterval(() => {
  const currentSlots = db.getSlots();
  const available = currentSlots.filter(s => s.status === 'available');
  const occupied = currentSlots.filter(s => s.status === 'occupied' && s.vehicle !== "AMBULANCE-1");

  if (Math.random() > 0.5 && available.length > 2) {
    // Occupy a random slot
    const pick = available[Math.floor(Math.random() * available.length)];
    const plate = 'OBU_' + Math.floor(1000 + Math.random() * 9000);
    db.updateSlotStatus(pick.id, 'occupied', plate);
    
    // Broadcast via WS
    io.emit('slot_update', { ...pick, status: 'occupied', vehicle: plate });
    console.log(`[SIMULATED_OCCUPATION] Automated vehicle ${plate} entered slot ${pick.id}`);
  } else if (occupied.length > 1) {
    // Free a slot
    const pick = occupied[Math.floor(Math.random() * occupied.length)];
    db.updateSlotStatus(pick.id, 'available', null);
    
    // Broadcast via WS
    io.emit('slot_update', { ...pick, status: 'available', vehicle: null });
    console.log(`[SIMULATED_RELEASE] Automated vehicle released slot ${pick.id}`);
  }
}, 40000);

// Set Port and listen
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`=============================================================`);
  console.log(`NEXUS-PARK VANET SERVICE STARTED SUCCESSFULLY`);
  console.log(`RSU Node Central Cloud endpoint live at: http://localhost:${PORT}`);
  console.log(`Connecting channels DSRC Frequency: 5.9 GHz`);
  console.log(`=============================================================`);
});
