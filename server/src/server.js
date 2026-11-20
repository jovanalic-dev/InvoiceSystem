import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import invoiceRoutes from './routes/invoices.js'
import clientRoutes from './routes/clients.js'

const app = express()
const PORT = process.env.PORT || 4000

// Middleware runs before our routes. It lets Vue call the API and lets Express read JSON.
app.use(cors())
app.use(express.json())

app.get('/api/health', (req, res) => res.json({ message: 'Invoice API is running' }))
app.use('/api/invoices', invoiceRoutes)
app.use('/api/clients', clientRoutes)

async function startServer() {
  try {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('Connected to MongoDB')
    app.listen(PORT, () => console.log(`API listening at http://localhost:${PORT}`))
  } catch (error) {
    console.error('Could not connect to MongoDB:', error.message)
    process.exit(1)
  }
}

startServer()
