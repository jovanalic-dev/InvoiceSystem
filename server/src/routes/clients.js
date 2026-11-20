import { Router } from 'express'
import Client from '../models/Client.js'

const router = Router()

// GET /api/clients - return newest clients first.
router.get('/', async (req, res) => {
  try {
    const clients = await Client.find().sort({ createdAt: -1 })
    res.json(clients)
  } catch (error) {
    res.status(500).json({ message: 'Could not load clients.', error: error.message })
  }
})

// POST /api/clients - save a new client in MongoDB.
router.post('/', async (req, res) => {
  try {
    const client = await Client.create(req.body)
    res.status(201).json(client)
  } catch (error) {
    res.status(400).json({ message: 'Could not create client.', error: error.message })
  }
})

// PATCH /api/clients/:id - update a saved client's contact details.
router.patch('/:id', async (req, res) => {
  try {
    const allowedFields = ['name', 'address', 'email', 'phone', 'company']
    const changes = Object.fromEntries(
      Object.entries(req.body).filter(([field]) => allowedFields.includes(field))
    )
    const client = await Client.findByIdAndUpdate(req.params.id, changes, { new: true, runValidators: true })
    if (!client) return res.status(404).json({ message: 'Client not found.' })
    res.json(client)
  } catch (error) {
    res.status(400).json({ message: 'Could not update client.', error: error.message })
  }
})

// DELETE /api/clients/:id - permanently remove a saved client.
router.delete('/:id', async (req, res) => {
  try {
    const client = await Client.findByIdAndDelete(req.params.id)
    if (!client) return res.status(404).json({ message: 'Client not found.' })
    res.json({ message: 'Client deleted.' })
  } catch (error) {
    res.status(400).json({ message: 'Could not delete client.', error: error.message })
  }
})

export default router
