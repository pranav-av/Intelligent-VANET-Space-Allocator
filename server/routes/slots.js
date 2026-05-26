const express = require('express');
const db = require('../db');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// Retrieve all slots
router.get('/', (req, res) => {
  return res.json(db.getSlots());
});

// Update slot status (Admin or Simulator level)
router.patch('/:id/status', (req, res) => {
  const { id } = req.params;
  const { status, vehicle } = req.body;

  if (!status) {
    return res.status(400).json({ error: "Missing state status parameter." });
  }

  const updatedSlot = db.updateSlotStatus(id, status, vehicle);
  if (!updatedSlot) {
    return res.status(404).json({ error: "Parking bay code not found." });
  }

  // Trigger WebSocket sync if server io context is available
  const io = req.app.get('io');
  if (io) {
    io.emit('slot_update', updatedSlot);
  }

  return res.json({ message: "Slot updated.", slot: updatedSlot });
});

// Add smart slot (Admin only)
router.post('/', verifyToken, (req, res) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: "Unauthorized: Admins only." });
  }

  const { id, zone, type } = req.body;
  if (!id || !zone || !type) {
    return res.status(400).json({ error: "Missing slot specifications." });
  }

  const existing = db.findSlotById(id);
  if (existing) {
    return res.status(409).json({ error: "Slot ID code conflict." });
  }

  const newSlot = {
    id,
    zone,
    type,
    status: "available",
    vehicle: null,
    sensorId: 'S-' + zone + Math.floor(10 + Math.random() * 89),
    rsuId: zone === 'A' ? 'RSU_NORTH' : 'RSU_SOUTH'
  };

  db.addSlot(newSlot);

  // Sync to websockets
  const io = req.app.get('io');
  if (io) {
    io.emit('slot_created', newSlot);
  }

  return res.status(201).json({ message: "Slot registered.", slot: newSlot });
});

// Delete slot (Admin only)
router.delete('/:id', verifyToken, (req, res) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: "Unauthorized: Admins only." });
  }

  const { id } = req.params;
  const existing = db.findSlotById(id);
  
  if (!existing) {
    return res.status(404).json({ error: "Slot code not found." });
  }

  db.deleteSlot(id);

  // Sync websockets
  const io = req.app.get('io');
  if (io) {
    io.emit('slot_deleted', { id });
  }

  return res.json({ message: "Slot dismantled." });
});

module.exports = router;
