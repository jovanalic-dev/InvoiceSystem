import mongoose from 'mongoose'

// A client is kept separately so the same person or company can receive many invoices.
const clientSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, trim: true, lowercase: true },
  address: { type: String, trim: true },
  phone: { type: String, trim: true },
  company: { type: String, trim: true }
}, { timestamps: true })

export default mongoose.model('Client', clientSchema)
