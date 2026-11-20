import { Router } from 'express'
import Invoice from '../models/Invoice.js'

const router = Router()

// GET /api/invoices - return newest invoices first.
router.get('/', async (req, res) => {
  try {
    const invoices = await Invoice.find().sort({ createdAt: -1 })
    res.json(invoices)
  } catch (error) {
    res.status(500).json({ message: 'Could not load invoices.', error: error.message })
  }
})

// POST /api/invoices - create one invoice from the JSON body sent by Vue.
router.post('/', async (req, res) => {
  try {
    const invoice = await Invoice.create(req.body)
    res.status(201).json(invoice)
  } catch (error) {
    res.status(400).json({ message: 'Could not create invoice.', error: error.message })
  }
})

// PATCH /api/invoices/:id/status - update a small part of an invoice.
router.patch('/:id/status', async (req, res) => {
  try {
    const invoice = await Invoice.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true, runValidators: true }
    )
    if (!invoice) return res.status(404).json({ message: 'Invoice not found.' })
    res.json(invoice)
  } catch (error) {
    res.status(400).json({ message: 'Could not update invoice.', error: error.message })
  }
})

// PATCH /api/invoices/:id - update the editable details of an invoice.
router.patch('/:id', async (req, res) => {
  try {
    const allowedFields = ['invoiceNumber', 'clientName', 'clientEmail', 'clientAddress', 'issueDate', 'billingPeriod', 'currency', 'items', 'amount', 'dueDate', 'notes']
    const changes = Object.fromEntries(
      Object.entries(req.body).filter(([field]) => allowedFields.includes(field))
    )
    const invoice = await Invoice.findByIdAndUpdate(
      req.params.id,
      changes,
      { new: true, runValidators: true }
    )
    if (!invoice) return res.status(404).json({ message: 'Invoice not found.' })
    res.json(invoice)
  } catch (error) {
    res.status(400).json({ message: 'Could not update invoice details.', error: error.message })
  }
})

// DELETE /api/invoices/:id - permanently remove an invoice.
router.delete('/:id', async (req, res) => {
  try {
    const invoice = await Invoice.findByIdAndDelete(req.params.id)
    if (!invoice) return res.status(404).json({ message: 'Invoice not found.' })
    res.json({ message: 'Invoice deleted.' })
  } catch (error) {
    res.status(400).json({ message: 'Could not delete invoice.', error: error.message })
  }
})

export default router
