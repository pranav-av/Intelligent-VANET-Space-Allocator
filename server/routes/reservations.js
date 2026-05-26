const express = require('express');
const db = require('../db');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// Get user reservations
router.get('/', verifyToken, (req, res) => {
  const all = db.getReservations();
  // Admins can see all reservations, users only their own
  if (req.user.role === 'ADMIN') {
    return res.json(all);
  } else {
    const userBookings = all.filter(r => r.userId === req.user.email);
    return res.json(userBookings);
  }
});

// Book a parking slot
router.post('/', verifyToken, (req, res) => {
  const { slotId, vehicleType, licensePlate, duration } = req.body;

  if (!slotId || !vehicleType || !licensePlate || !duration) {
    return res.status(400).json({ error: "Missing allocation parameters." });
  }

  const slot = db.findSlotById(slotId);
  if (!slot) {
    return res.status(404).json({ error: "Selected slot code invalid." });
  }
  if (slot.status !== 'available') {
    return res.status(409).json({ error: "Bay occupied or already reserved by other OBU." });
  }

  // Deduct user balance
  const user = db.findUserByEmail(req.user.email);
  const durHrs = parseInt(duration);
  const rate = slot.type === 'EV' ? 6.00 : 4.00;
  const cost = durHrs * rate;

  if (user.balance < cost) {
    return res.status(402).json({ error: "Payment required: Insufficient transponder balance." });
  }

  // Deduct
  db.updateUser(user.email, { balance: user.balance - cost });

  // Update Slot Status
  db.updateSlotStatus(slotId, 'reserved', licensePlate);

  // Record Reservation
  const tktId = 'TKT-' + Math.floor(1000 + Math.random() * 9000);
  const newBooking = {
    id: tktId,
    userId: user.email,
    slotId,
    vehicleType,
    licensePlate,
    duration: duration + ' hrs',
    status: 'active',
    timestamp: new Date().toLocaleTimeString()
  };

  db.addReservation(newBooking);

  // Sync to websockets
  const io = req.app.get('io');
  if (io) {
    io.emit('slot_update', { ...slot, status: 'reserved', vehicle: licensePlate });
    io.emit('reservation_created', newBooking);
  }

  return res.status(201).json({
    message: "Reservation secured under transponder link.",
    booking: newBooking,
    remainingBalance: user.balance - cost
  });
});

// Release a reserved slot
router.post('/:id/release', verifyToken, (req, res) => {
  const { id } = req.params;
  const all = db.getReservations();
  const booking = all.find(r => r.id === id);

  if (!booking) {
    return res.status(404).json({ error: "Booking ticket hash invalid." });
  }

  if (booking.userId !== req.user.email && req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: "Forbidden: Unauthorized access to release." });
  }

  if (booking.status === 'completed') {
    return res.status(400).json({ error: "Booking session already terminated." });
  }

  // Release booking status
  db.updateReservationStatus(id, 'completed');

  // Reset slot state to available
  const slot = db.findSlotById(booking.slotId);
  if (slot) {
    db.updateSlotStatus(booking.slotId, 'available', null);
  }

  // Sync websockets
  const io = req.app.get('io');
  if (io) {
    if (slot) {
      io.emit('slot_update', { ...slot, status: 'available', vehicle: null });
    }
    io.emit('reservation_released', { id, slotId: booking.slotId });
  }

  return res.json({ message: "Transponder channel released.", slotId: booking.slotId });
});

module.exports = router;
