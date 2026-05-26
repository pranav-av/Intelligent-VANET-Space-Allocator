const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'db.json');

// Core database read/write actions
function readDb() {
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    console.error("DB Read Error, initializing default structures:", error);
    return { users: [], slots: [], reservations: [] };
  }
}

function writeDb(data) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error("DB Write Error:", error);
    return false;
  }
}

module.exports = {
  readDb,
  writeDb,

  // Users Helpers
  findUserByEmail: (email) => {
    const db = readDb();
    return db.users.find(u => u.email === email);
  },

  addUser: (user) => {
    const db = readDb();
    db.users.push(user);
    writeDb(db);
    return user;
  },

  updateUser: (email, updatedFields) => {
    const db = readDb();
    const idx = db.users.findIndex(u => u.email === email);
    if (idx !== -1) {
      db.users[idx] = { ...db.users[idx], ...updatedFields };
      writeDb(db);
      return db.users[idx];
    }
    return null;
  },

  // Slots Helpers
  getSlots: () => {
    const db = readDb();
    return db.slots;
  },

  findSlotById: (id) => {
    const db = readDb();
    return db.slots.find(s => s.id === id);
  },

  updateSlotStatus: (id, status, vehicle = null) => {
    const db = readDb();
    const idx = db.slots.findIndex(s => s.id === id);
    if (idx !== -1) {
      db.slots[idx].status = status;
      db.slots[idx].vehicle = vehicle;
      writeDb(db);
      return db.slots[idx];
    }
    return null;
  },

  addSlot: (slot) => {
    const db = readDb();
    db.slots.push(slot);
    writeDb(db);
    return slot;
  },

  deleteSlot: (id) => {
    const db = readDb();
    db.slots = db.slots.filter(s => s.id !== id);
    writeDb(db);
    return true;
  },

  // Reservations Helpers
  getReservations: () => {
    const db = readDb();
    return db.reservations;
  },

  addReservation: (reservation) => {
    const db = readDb();
    db.reservations.unshift(reservation);
    writeDb(db);
    return reservation;
  },

  updateReservationStatus: (id, status) => {
    const db = readDb();
    const idx = db.reservations.findIndex(r => r.id === id);
    if (idx !== -1) {
      db.reservations[idx].status = status;
      writeDb(db);
      return db.reservations[idx];
    }
    return null;
  }
};
