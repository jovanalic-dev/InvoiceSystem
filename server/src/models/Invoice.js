import mongoose from 'mongoose'

// A schema describes the fields that every invoice document can have in MongoDB.
const invoiceSchema = new mongoose.Schema({
  invoiceNumber: { type: String, required: true, unique: true },
  clientName: { type: String, required: true },
  clientEmail: { type: String },
  clientAddress: { type: String, default: '' },
  issueDate: { type: Date, default: Date.now },
  billingPeriod: { type: String, default: '' },
  currency: { type: String, default: 'USD' },
  items: [{
    description: { type: String, default: '' },
    quantity: { type: Number, min: 0, default: 1 },
    rate: { type: Number, min: 0, default: 0 }
  }],
  amount: { type: Number, required: true, min: 0 },
  dueDate: { type: Date, required: true },
  status: { type: String, enum: ['Draft', 'Pending', 'Paid', 'Overdue'], default: 'Draft' },
  notes: { type: String, default: '' }
}, { timestamps: true })

export default mongoose.model('Invoice', invoiceSchema)
