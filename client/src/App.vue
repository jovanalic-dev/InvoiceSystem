<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ArrowDownToLine, ArrowUpRight, Bell, CalendarDays, Check, CheckCircle2, ChevronDown, CircleHelp,
  CreditCard, FilePlus2, FileText, Filter, LayoutDashboard, MoreHorizontal, Plus, Printer,
  Search, Settings, Sparkles, Trash2, Users, WalletCards, X
} from 'lucide-vue-next'
import InvoiceBuilder from './components/InvoiceBuilder.vue'
import ClientForm from './components/ClientForm.vue'

// Keeping this sample data in the front end makes the first run feel useful before MongoDB is connected.
const invoices = ref([
  { id: 'INV-1048', client: 'Northstar Studio', email: 'hello@northstar.studio', date: 'Dec 12, 2024', due: 'Dec 26, 2024', amount: 2800, status: 'Paid', initials: 'NS', color: 'bg-[#dcefe2] text-[#23633d]' },
  { id: 'INV-1047', client: 'Marlow Coffee Co.', email: 'finance@marlow.coffee', date: 'Dec 10, 2024', due: 'Dec 24, 2024', amount: 1450, status: 'Pending', initials: 'MC', color: 'bg-[#f8e4be] text-[#93631c]' },
  { id: 'INV-1046', client: 'Field & Form', email: 'ops@fieldandform.co', date: 'Dec 08, 2024', due: 'Dec 22, 2024', amount: 3200, status: 'Overdue', initials: 'FF', color: 'bg-[#f6d9d0] text-[#a84f3b]' },
  { id: 'INV-1045', client: 'Olive & Oak', email: 'pay@oliveandoak.com', date: 'Dec 05, 2024', due: 'Dec 19, 2024', amount: 980, status: 'Paid', initials: 'OO', color: 'bg-[#e4ddf3] text-[#684d9d]' },
  { id: 'INV-1044', client: 'Civic Works', email: 'accounts@civicworks.org', date: 'Dec 02, 2024', due: 'Dec 16, 2024', amount: 2100, status: 'Draft', initials: 'CW', color: 'bg-[#dde4e7] text-[#53656b]' }
])

const activeView = ref('Overview')
const searchQuery = ref('')
const showModal = ref(false)
const showClientModal = ref(false)
const editingClientId = ref(null)
const showDetails = ref(false)
const showDeleteConfirm = ref(false)
const showDeleteClientConfirm = ref(false)
const selectedInvoice = ref(null)
const selectedClient = ref(null)
const editingInvoice = ref(false)
const editForm = ref({ client: '', email: '', amount: '', due: '', notes: '' })
const toast = ref('')
const toastType = ref('success')
let toastTimer
function dateToInputValue(date) {
  return date.toISOString().slice(0, 10)
}

function oneMonthFromToday() {
  const date = new Date()
  date.setMonth(date.getMonth() + 1)
  return dateToInputValue(date)
}

// Generate the next invoice number in the format INV-YYYY-###.
const nextInvoiceNumber = computed(() => {
  const year = new Date().getFullYear()
  const prefix = `INV-${year}-`
  const usedNumbers = invoices.value.map((invoice) => invoice.id || '').filter((number) => number.startsWith(prefix)).map((number) => Number(number.replace(prefix, ''))).filter(Number.isFinite)
  return `${prefix}${String(Math.max(0, ...usedNumbers) + 1).padStart(3, '0')}`
})

function emptyInvoiceForm() {
  return { invoiceNumber: nextInvoiceNumber.value, client: '', email: '', address: '', issueDate: dateToInputValue(new Date()), billingPeriod: '', currency: 'USD', due: oneMonthFromToday(), notes: '', items: [{ description: '', quantity: 1, rate: 0 }] }
}

const form = ref(emptyInvoiceForm())
const clientForm = ref({ name: '', address: '', email: '', phone: '', company: '' })
const clients = ref([])
const API_URL = 'http://localhost:4000/api'
const selectedRange = ref('30')

const rangeLabel = computed(() => ({ '7': 'Last 7 days', '30': 'Last 30 days', '90': 'Last 90 days', '365': 'Last year', all: 'All time' }[selectedRange.value]))
const invoiceTotal = computed(() => form.value.items.reduce((total, item) => total + (Number(item.quantity) || 0) * (Number(item.rate) || 0), 0))

// The filter uses the invoice creation date. For sample data, using the newest
// invoice as the reference keeps the demo useful even when the sample dates are old.
const visibleInvoices = computed(() => {
  if (selectedRange.value === 'all' || !invoices.value.length) return invoices.value
  const dates = invoices.value.map((invoice) => new Date(invoice.date).getTime()).filter(Number.isFinite)
  const referenceDate = new Date(Math.max(...dates, Date.now()))
  const startDate = new Date(referenceDate)
  startDate.setDate(startDate.getDate() - Number(selectedRange.value))
  return invoices.value.filter((invoice) => new Date(invoice.date) >= startDate && new Date(invoice.date) <= referenceDate)
})

const filteredInvoices = computed(() => invoices.value.filter((invoice) => {
  const query = searchQuery.value.toLowerCase()
  return visibleInvoices.value.includes(invoice) && (invoice.client.toLowerCase().includes(query) || invoice.id.toLowerCase().includes(query))
}))

// These values are calculated from the same invoice list that comes from MongoDB.
// That means the overview changes automatically after an invoice is created, paid, or deleted.
const dashboardStats = computed(() => {
  const paidInvoices = visibleInvoices.value.filter((invoice) => invoice.status === 'Paid')
  const unpaidInvoices = visibleInvoices.value.filter((invoice) => invoice.status !== 'Paid')
  const clientNames = clients.value.length ? new Set(clients.value.map((client) => client.name)) : new Set(visibleInvoices.value.map((invoice) => invoice.client))
  const totalInvoices = visibleInvoices.value.length
  return {
    revenue: paidInvoices.reduce((total, invoice) => total + Number(invoice.amount || 0), 0),
    outstanding: unpaidInvoices.reduce((total, invoice) => total + Number(invoice.amount || 0), 0),
    outstandingCount: unpaidInvoices.length,
    paidRate: totalInvoices ? Math.round((paidInvoices.length / totalInvoices) * 1000) / 10 : 0,
    clients: clientNames.size
  }
})

// Group paid invoice amounts into the six chart months shown in the dashboard.
const revenueChart = computed(() => {
  const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const totals = months.map((month) => visibleInvoices.value
    .filter((invoice) => invoice.status === 'Paid' && new Date(invoice.date).toLocaleDateString('en-US', { month: 'short' }) === month)
    .reduce((total, invoice) => total + Number(invoice.amount || 0), 0))
  const largest = Math.max(...totals, 1)
  return months.map((month, index) => ({ month, amount: totals[index], height: Math.max(12, Math.round((totals[index] / largest) * 88)) }))
})

const money = (number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(number)

function notify(message, type = 'success') {
  toast.value = message
  toastType.value = type
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => { toast.value = '' }, 3600)
}

// MongoDB uses different field names from the friendly names used by our table.
// This helper converts one database invoice into the shape our Vue template expects.
function formatInvoice(invoice) {
  const clientName = invoice.clientName || 'Unnamed client'
  const dueDate = new Date(invoice.dueDate)
  return {
    databaseId: invoice._id,
    id: invoice.invoiceNumber,
    client: clientName,
    email: invoice.clientEmail || 'No email added',
    address: invoice.clientAddress || '',
    issueDateInput: invoice.issueDate ? dateToInputValue(new Date(invoice.issueDate)) : dateToInputValue(new Date()),
    issueDate: invoice.issueDate ? new Date(invoice.issueDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '',
    billingPeriod: invoice.billingPeriod || '',
    currency: invoice.currency || 'USD',
    items: invoice.items || [{ description: invoice.notes || 'Invoice services', quantity: 1, rate: invoice.amount }],
    date: new Date(invoice.createdAt || Date.now()).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    dueDateInput: invoice.dueDate ? dateToInputValue(new Date(invoice.dueDate)) : dateToInputValue(new Date()),
    due: dueDate.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    amount: invoice.amount,
    notes: invoice.notes || '',
    status: invoice.status,
    initials: clientName.split(' ').map((word) => word[0]).join('').slice(0, 2).toUpperCase(),
    color: 'bg-[#dde4e7] text-[#53656b]'
  }
}

function addInvoiceItem() {
  form.value.items.push({ description: '', quantity: 1, rate: 0 })
}

function removeInvoiceItem(index) {
  if (form.value.items.length === 1) return
  form.value.items.splice(index, 1)
}

function printInvoice(invoice = selectedInvoice.value) {
  if (!invoice) return
  const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[character])
  const invoiceMoney = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: invoice.currency || 'USD', maximumFractionDigits: 2 }).format(value || 0)
  const rows = invoice.items.map((item) => `<tr><td>${safe(item.description || 'Service')}</td><td>${item.quantity}</td><td>${invoiceMoney(item.rate)}</td><td>${invoiceMoney((item.quantity || 0) * (item.rate || 0))}</td></tr>`).join('')
  const blankRows = Array.from({ length: Math.max(0, 3 - invoice.items.length) }, () => '<tr class="blank-row"><td></td><td></td><td></td><td></td></tr>').join('')
  const printWindow = window.open('', '_blank', 'width=900,height=700')
  if (!printWindow) return notify('Please allow pop-ups to print the invoice.', 'error')
  printWindow.document.write(`<!doctype html><html><head><title>Invoice - ${safe(invoice.id)}</title><style>
    @page{size:A4;margin:16mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#25292d;font-size:11px;line-height:1.35;margin:0}h1{color:#2161bf;font-size:28px;letter-spacing:.04em;text-align:center;margin:8px 0 42px}h2{font-size:11px;text-transform:uppercase;margin:0 0 12px;font-weight:700}p{margin:3px 0}.blue{color:#2161bf;font-weight:700}.top-grid{display:grid;grid-template-columns:1fr 1fr;gap:70px;margin-bottom:32px}.details{display:grid;grid-template-columns:1fr 1.15fr;gap:28px;margin-bottom:27px}.detail-row{display:grid;grid-template-columns:150px 1fr;margin:5px 0}.detail-row .value{color:#2161bf;font-weight:700}.section-title{margin-bottom:7px}.items{border-collapse:collapse;width:100%;table-layout:fixed}.items th,.items td{border:1px solid #ccd9e8;padding:6px;text-align:left}.items th{color:#a9afb7;font-weight:700;background:#fbfcfd}.items th:nth-child(1),.items td:nth-child(1){width:58%}.items th:nth-child(2),.items td:nth-child(2){width:13%;text-align:center}.items th:nth-child(3),.items td:nth-child(3){width:15%;text-align:right}.items th:nth-child(4),.items td:nth-child(4){width:14%;text-align:right}.items .blank-row td{height:23px}.totals{margin:13px 0 30px 64%;width:36%}.total-row{display:flex;justify-content:space-between;margin:5px 0}.total-row.grand{font-size:14px;color:#2161bf;font-weight:700;margin-top:10px}.payment{margin-top:16px}.payment p{margin:6px 0}.terms{margin-top:18px}.terms ol{margin:5px 0 0 18px;padding:0;color:#666}.footer{text-align:center;font-style:italic;margin-top:38px}.footer strong{display:block;color:#2161bf;font-style:normal;margin-top:8px}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
  </style></head><body><h1>INVOICE</h1><div class="top-grid"><div><h2>Your business details</h2><p class="blue">Ericka Asorio</p><p class="blue">Pangasinan, Philippines</p><p class="blue">sorioericka@gmail.com</p><p class="blue">63 9061295981</p></div><div><h2>Bill to (client)</h2><p class="blue">${safe(invoice.client)}</p><p class="blue">${safe(invoice.address)}</p></div></div><div class="details"><div><h2>Invoice details</h2><div class="detail-row"><span>Invoice Number:</span><span class="value">${safe(invoice.id)}</span></div><div class="detail-row"><span>Date of Issue:</span><span class="value">${safe(invoice.issueDate)}</span></div><div class="detail-row"><span>Billing Period:</span><span class="value">${safe(invoice.billingPeriod || '—')}</span></div><div class="detail-row"><span>Currency:</span><span class="value">${safe(invoice.currency)}</span></div></div></div><h2 class="section-title">Service breakdown</h2><table class="items"><thead><tr><th>Description of Service</th><th>Hours/Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${rows}${blankRows}</tbody></table><div class="totals"><div class="total-row"><span>Subtotal:</span><strong>${invoiceMoney(invoice.amount)}</strong></div><div class="total-row grand"><span>TOTAL<br/>DUE:</span><strong>${invoiceMoney(invoice.amount)}</strong></div></div><div class="payment"><h2>Payment methods</h2><p>Please select ONE of the following payment methods. Details are provided for your convenience.</p><p><strong>OPTION 1: WISE (Recommended - Lowest Fees)</strong></p><p>Account Holder Name: <span class="blue">Ericka Asorio</span><br/>Wise Email: <span class="blue">sorioericka@gmail.com</span><br/>Wise Account Number (${safe(invoice.currency)}): <span class="blue">8313826197</span><br/>Routing Number (ACH): <span class="blue">26073150</span><br/>SWIFT/BIC (International): <span class="blue">CMFGUS33</span></p><p><strong>OPTION 2: PAYPAL</strong></p><p>Payoneer Email: <span class="blue">sorioericka@gmail.com</span></p><p><strong>TRANSFER FEE NOTE</strong></p><p>• All transfer fees are the responsibility of the CLIENT. Please ensure the full invoice amount is received.</p></div><div class="terms"><h2>Terms &amp; Conditions</h2><ol><li>Payment is due within 14 days of invoice date unless otherwise agreed in writing.</li><li>All amounts are in ${safe(invoice.currency)}. Currency conversion rates are determined at time of transfer.</li><li>Questions about this invoice? Contact me at sorioericka@gmail.com</li></ol></div><div class="footer">Thank you for your business! I appreciate the opportunity to work with you.<strong>Ericka Asorio</strong></div></body></html>`)
  printWindow.document.close()
  printWindow.focus()
  printWindow.print()
}

function openDetails(invoice) {
  selectedInvoice.value = invoice
  showDetails.value = true
}

function startEditing() {
  const invoice = selectedInvoice.value
  form.value = {
    invoiceNumber: invoice.id,
    client: invoice.client,
    email: invoice.email === 'No email added' ? '' : invoice.email,
    address: invoice.address || '',
    issueDate: invoice.issueDateInput || dateToInputValue(new Date(invoice.issueDate || invoice.date || Date.now())),
    billingPeriod: invoice.billingPeriod || '',
    currency: invoice.currency || 'USD',
    due: invoice.dueDateInput || dateToInputValue(new Date(invoice.due || Date.now())),
    notes: invoice.notes || '',
    items: (invoice.items || []).map((item) => ({ ...item }))
  }
  editingInvoice.value = true
}

async function saveInvoiceDetails() {
  if (!selectedInvoice.value?.databaseId) return notify('This sample invoice is not saved in MongoDB yet.', 'info')
  try {
    const response = await fetch(`${API_URL}/invoices/${selectedInvoice.value.databaseId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        invoiceNumber: form.value.invoiceNumber,
        clientName: form.value.client,
        clientEmail: form.value.email,
        clientAddress: form.value.address,
        issueDate: form.value.issueDate,
        billingPeriod: form.value.billingPeriod,
        currency: form.value.currency,
        items: form.value.items,
        amount: invoiceTotal.value,
        dueDate: form.value.due,
        notes: form.value.notes
      })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || 'Could not update invoice')
    }
    const updatedInvoice = formatInvoice(await response.json())
    const index = invoices.value.findIndex((invoice) => invoice.databaseId === updatedInvoice.databaseId)
    if (index !== -1) invoices.value[index] = updatedInvoice
    selectedInvoice.value = updatedInvoice
    editingInvoice.value = false
    notify('Invoice details updated.')
  } catch (error) {
    notify(error.message, 'error')
  }
}

async function markAsPaid() {
  if (!selectedInvoice.value?.databaseId) return notify('This sample invoice is not saved in MongoDB yet.', 'info')
  try {
    const response = await fetch(`${API_URL}/invoices/${selectedInvoice.value.databaseId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Paid' })
    })
    if (!response.ok) throw new Error('Could not update invoice')
    const updatedInvoice = formatInvoice(await response.json())
    const index = invoices.value.findIndex((invoice) => invoice.databaseId === updatedInvoice.databaseId)
    if (index !== -1) invoices.value[index] = updatedInvoice
    selectedInvoice.value = updatedInvoice
    notify('Invoice marked as paid.')
  } catch (error) {
    notify(error.message, 'error')
  }
}

async function deleteSelectedInvoice() {
  if (!selectedInvoice.value?.databaseId) return notify('This sample invoice is not saved in MongoDB yet.', 'info')
  showDeleteConfirm.value = true
}

async function confirmDeleteInvoice() {
  showDeleteConfirm.value = false
  try {
    const response = await fetch(`${API_URL}/invoices/${selectedInvoice.value.databaseId}`, { method: 'DELETE' })
    if (!response.ok) throw new Error('Could not delete invoice')
    invoices.value = invoices.value.filter((invoice) => invoice.databaseId !== selectedInvoice.value.databaseId)
    showDetails.value = false
    selectedInvoice.value = null
    notify('Invoice deleted.')
  } catch (error) {
    notify(error.message, 'error')
  }
}

// Load the saved invoices when the page opens.
async function loadInvoices() {
  try {
    const response = await fetch(`${API_URL}/invoices`)
    if (!response.ok) throw new Error('Could not load invoices')
    const savedInvoices = await response.json()
    invoices.value = savedInvoices.map(formatInvoice)
  } catch (error) {
    // Keeping the sample data visible makes it easier to learn while the API is offline.
    console.warn('Invoice API unavailable:', error.message)
  }
}

async function loadClients() {
  try {
    const response = await fetch(`${API_URL}/clients`)
    if (!response.ok) throw new Error('Could not load clients')
    clients.value = await response.json()
  } catch (error) {
    console.warn('Client API unavailable:', error.message)
  }
}

function openNewClient() {
  editingClientId.value = null
  clientForm.value = { name: '', address: '', email: '', phone: '', company: '' }
  showClientModal.value = true
}

function openEditClient(client) {
  editingClientId.value = client._id
  clientForm.value = { name: client.name || '', address: client.address || '', email: client.email || '', phone: client.phone || '', company: client.company || '' }
  showClientModal.value = true
}

function requestDeleteClient() {
  selectedClient.value = clients.value.find((client) => client._id === editingClientId.value) || null
  showClientModal.value = false
  if (selectedClient.value) showDeleteClientConfirm.value = true
}

async function confirmDeleteClient() {
  if (!selectedClient.value?._id) return
  try {
    const response = await fetch(`${API_URL}/clients/${selectedClient.value._id}`, { method: 'DELETE' })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || 'Could not delete client')
    }
    clients.value = clients.value.filter((client) => client._id !== selectedClient.value._id)
    const deletedName = selectedClient.value.name
    showDeleteClientConfirm.value = false
    selectedClient.value = null
    editingClientId.value = null
    notify(`${deletedName} was deleted.`)
  } catch (error) {
    notify(error.message, 'error')
  }
}

async function createClient() {
  if (!clientForm.value.name) return notify('Add a client name first.', 'error')
  try {
    const response = await fetch(`${API_URL}/clients${editingClientId.value ? `/${editingClientId.value}` : ''}`, {
      method: editingClientId.value ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(clientForm.value)
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || 'Could not create client')
    }
    const savedClient = await response.json()
    if (editingClientId.value) {
      const index = clients.value.findIndex((client) => client._id === savedClient._id)
      if (index !== -1) clients.value[index] = savedClient
    } else {
      clients.value.unshift(savedClient)
    }
    showClientModal.value = false
    clientForm.value = { name: '', address: '', email: '', phone: '', company: '' }
    const wasEditing = Boolean(editingClientId.value)
    notify(wasEditing ? 'Client details updated.' : 'Client saved to MongoDB.')
    editingClientId.value = null
  } catch (error) {
    notify(`Could not save client: ${error.message}`, 'error')
  }
}

// Save the form through Express, which then saves it in MongoDB.
async function createInvoice() {
  if (!form.value.client || !invoiceTotal.value) return notify('Add a client and at least one priced item first.', 'error')
  try {
    const response = await fetch(`${API_URL}/invoices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        invoiceNumber: form.value.invoiceNumber,
        clientName: form.value.client,
        clientEmail: form.value.email,
        clientAddress: form.value.address,
        issueDate: form.value.issueDate,
        billingPeriod: form.value.billingPeriod,
        currency: form.value.currency,
        items: form.value.items,
        amount: invoiceTotal.value,
        dueDate: form.value.due,
        status: 'Draft',
        notes: form.value.notes
      })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || 'Could not save invoice')
    }
    const savedInvoice = await response.json()
    invoices.value.unshift(formatInvoice(savedInvoice))
    showModal.value = false
    form.value = emptyInvoiceForm()
    notify('Invoice saved to MongoDB.')
  } catch (error) {
    notify(`Could not save invoice: ${error.message}`, 'error')
  }
}

function comingSoon(label) { notify(`${label} is ready for the next step.`, 'info') }

// Close the currently open layer with the Escape key.
function handleKeyboardClose(event) {
  if (event.key !== 'Escape') return

  if (showDeleteConfirm.value) {
    showDeleteConfirm.value = false
  } else if (showDeleteClientConfirm.value) {
    showDeleteClientConfirm.value = false
  } else if (editingInvoice.value) {
    editingInvoice.value = false
  } else if (showDetails.value) {
    showDetails.value = false
  } else if (showModal.value) {
    showModal.value = false
  } else if (showClientModal.value) {
    showClientModal.value = false
  }
}

onMounted(() => {
  loadInvoices()
  loadClients()
  window.addEventListener('keydown', handleKeyboardClose)
})

watch(showModal, (isOpen) => {
  if (isOpen) form.value = emptyInvoiceForm()
})

onBeforeUnmount(() => window.removeEventListener('keydown', handleKeyboardClose))
</script>

<template>
  <div class="min-h-screen bg-cream text-ink">
    <aside class="fixed inset-y-0 left-0 hidden w-[248px] flex-col border-r border-[#e2e9e4] bg-white px-5 py-6 lg:flex">
      <div class="flex items-center gap-3 px-2">
        <div class="grid h-9 w-9 place-items-center rounded-xl bg-forest text-white shadow-sm"><WalletCards :size="19" /></div>
        <span class="font-display text-lg font-extrabold tracking-tight">ledgerly</span>
      </div>
      <div class="mt-12 flex-1">
        <p class="px-3 text-[11px] font-bold uppercase tracking-[.18em] text-[#a0aea6]">Workspace</p>
        <nav class="mt-4 space-y-1">
          <button v-for="item in [{name:'Overview', icon:LayoutDashboard},{name:'Invoices', icon:FileText},{name:'Clients', icon:Users},{name:'Payments', icon:CreditCard}]" :key="item.name" @click="activeView = item.name" :class="activeView === item.name ? 'bg-[#e7f3ea] text-forest' : 'text-[#697a70] hover:bg-[#f5f8f5]'" class="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition">
            <component :is="item.icon" :size="18" :stroke-width="activeView === item.name ? 2.4 : 1.8" /> {{ item.name }}
          </button>
        </nav>
        <p class="mt-10 px-3 text-[11px] font-bold uppercase tracking-[.18em] text-[#a0aea6]">Manage</p>
        <nav class="mt-4 space-y-1">
          <button @click="comingSoon('Reports')" class="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-[#697a70] hover:bg-[#f5f8f5]"><ArrowUpRight :size="18" /> Reports</button>
          <button @click="comingSoon('Settings')" class="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-[#697a70] hover:bg-[#f5f8f5]"><Settings :size="18" /> Settings</button>
        </nav>
      </div>
      <div class="rounded-2xl bg-forest p-4 text-white">
        <div class="mb-3 flex items-center justify-between"><Sparkles :size="17" /><span class="rounded-full bg-white/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider">Pro tip</span></div>
        <p class="text-sm font-semibold leading-5">Get paid 2.4 days faster with automatic reminders.</p>
        <button @click="comingSoon('Automatic reminders')" class="mt-4 text-xs font-bold text-[#bce5c6] underline underline-offset-4">Learn how</button>
      </div>
      <div class="mt-5 flex items-center gap-3 border-t border-[#e8eee9] pt-5">
        <div class="grid h-9 w-9 place-items-center rounded-full bg-[#f5d8c2] text-xs font-extrabold text-[#8a5433]">EA</div>
        <div class="min-w-0 flex-1"><p class="truncate text-sm font-bold">Ericka Asorio</p><p class="truncate text-xs text-[#84938b]">Owner account</p></div>
        <ChevronDown :size="16" class="text-[#84938b]" />
      </div>
    </aside>

    <main class="lg:ml-[248px]">
      <InvoiceBuilder v-if="showModal" :form="form" :clients="clients" :invoice-total="invoiceTotal" @close="showModal = false" @submit="createInvoice" @add-client="showModal = false; openNewClient()" />
      <InvoiceBuilder v-if="editingInvoice && selectedInvoice" :form="form" :clients="clients" :invoice-total="invoiceTotal" :editing="true" @close="editingInvoice = false" @submit="saveInvoiceDetails" />
      <ClientForm v-if="showClientModal" :form="clientForm" :editing="Boolean(editingClientId)" @close="showClientModal = false" @submit="createClient" @delete="requestDeleteClient" />
      <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="scale-95 opacity-0" enter-to-class="scale-100 opacity-100" leave-active-class="transition duration-150 ease-in" leave-from-class="scale-100 opacity-100" leave-to-class="scale-95 opacity-0"><div v-if="showDeleteClientConfirm && selectedClient" class="fixed inset-0 z-[70] grid place-items-center bg-[#102319]/40 p-4 backdrop-blur-sm" @click.self="showDeleteClientConfirm = false"><div class="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl md:p-7"><div class="grid h-12 w-12 place-items-center rounded-2xl bg-[#fbe5e0] text-[#ad5947]"><Trash2 :size="21" /></div><h2 class="mt-5 font-display text-xl font-extrabold">Delete this client?</h2><p class="mt-2 text-sm leading-6 text-[#718077]">You are about to permanently delete <strong class="text-ink">{{ selectedClient.name }}</strong>. Existing invoices will not be deleted.</p><div class="mt-7 flex gap-3"><button @click="showDeleteClientConfirm = false" class="flex-1 rounded-xl border border-[#dce6df] px-4 py-3 text-sm font-bold text-[#66766d] hover:bg-[#f4f7f4]">Keep client</button><button @click="confirmDeleteClient" class="flex-1 rounded-xl bg-[#b85b47] px-4 py-3 text-sm font-bold text-white hover:bg-[#9f4e3e]">Delete client</button></div></div></div></Transition>
      <button v-if="showDetails && selectedInvoice && !editingInvoice" @click="printInvoice()" class="fixed bottom-7 right-7 z-50 flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-forest shadow-xl ring-1 ring-[#dce6df] hover:bg-[#f3faf4]"><Printer :size="17" /> Print invoice</button>
      <header class="flex h-[76px] items-center justify-between border-b border-[#e2e9e4] bg-white/85 px-5 backdrop-blur md:px-10">
        <div class="flex items-center gap-3"><button class="lg:hidden" @click="comingSoon('Menu')"><LayoutDashboard :size="20" /></button><div><p class="text-xs font-semibold text-[#8a9990]">Tuesday, December 17, 2024</p><h1 class="font-display text-xl font-extrabold tracking-tight">Good morning, Ericka <span class="ml-1">✦</span></h1></div></div>
        <div class="flex items-center gap-4"><button @click="comingSoon('Notifications')" class="relative grid h-10 w-10 place-items-center rounded-xl border border-[#e2e9e4] text-[#77877d] hover:bg-[#f5f8f5]"><Bell :size="18" /><span class="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#ee8c62]"></span></button><button @click="showModal = true" class="hidden items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#163b2d] sm:flex"><Plus :size="17" /> New invoice</button></div>
      </header>

      <section v-if="activeView === 'Clients'" class="min-h-[calc(100vh-76px)] bg-cream px-5 py-7 md:px-10 md:py-9"><div class="mx-auto max-w-[1220px]"><div class="flex flex-wrap items-end justify-between gap-4"><div><p class="mb-1 text-sm font-semibold text-[#7e8f84]">Your saved contacts</p><h2 class="font-display text-3xl font-extrabold tracking-[-.04em] md:text-4xl">Clients</h2><p class="mt-2 text-sm text-[#84938b]">Manage billing addresses and contact details in one place.</p></div><button @click="openNewClient" class="flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-bold text-white hover:bg-[#163b2d]"><Plus :size="17" /> Add client</button></div><div class="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3"><div v-for="client in clients" :key="client._id" class="rounded-2xl border border-[#dfe8e1] bg-white p-5 shadow-soft"><div class="flex items-start justify-between"><div class="flex items-center gap-3"><div class="grid h-10 w-10 place-items-center rounded-full bg-[#e4f3e7] text-sm font-extrabold text-forest">{{ client.name.slice(0, 2).toUpperCase() }}</div><div><h3 class="text-sm font-extrabold">{{ client.name }}</h3><p class="mt-0.5 text-xs text-[#84938b]">{{ client.company || 'Individual client' }}</p></div></div><button @click="openEditClient(client)" class="rounded-lg px-2 py-1.5 text-xs font-bold text-forest hover:bg-[#eef6ef]">Edit</button></div><div class="mt-5 space-y-2 border-t border-[#edf1ee] pt-4 text-sm text-[#718077]"><p>{{ client.address || 'No address saved' }}</p><p>{{ client.email || 'No email saved' }}</p><p>{{ client.phone || 'No phone saved' }}</p></div></div><div v-if="!clients.length" class="col-span-full rounded-2xl border border-dashed border-[#cbd9ce] bg-white p-12 text-center"><Users :size="28" class="mx-auto text-forest" /><h3 class="mt-4 font-display text-lg font-extrabold">No clients yet</h3><p class="mt-1 text-sm text-[#84938b]">Add your first client to use them on invoices.</p><button @click="openNewClient" class="mt-5 rounded-xl bg-forest px-4 py-2.5 text-sm font-bold text-white">Add your first client</button></div></div></div></section>

      <div v-if="activeView !== 'Clients'" class="grid-paper min-h-[calc(100vh-76px)] px-5 py-7 md:px-10 md:py-9">
        <div class="mx-auto max-w-[1220px]">
          <div class="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p class="mb-1 text-sm font-semibold text-[#7e8f84]">Your business at a glance</p><h2 class="font-display text-3xl font-extrabold tracking-[-.04em] md:text-4xl">Overview</h2></div><label class="flex items-center gap-2 rounded-xl border border-[#dfe8e1] bg-white px-3 py-2 text-sm font-semibold text-[#617269]"><CalendarDays :size="16" class="text-forest" /><select v-model="selectedRange" aria-label="Choose date range" class="cursor-pointer appearance-none bg-transparent outline-none"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option><option value="all">All time</option></select><ChevronDown :size="15" /></label></div>

          <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div class="rounded-2xl border border-[#dfe8e1] bg-white p-5 shadow-soft"><div class="flex items-center justify-between"><p class="text-sm font-semibold text-[#77877d]">Total revenue</p><span class="grid h-8 w-8 place-items-center rounded-lg bg-[#e4f3e7] text-forest"><ArrowUpRight :size="16" /></span></div><p class="mt-5 font-display text-3xl font-extrabold tracking-tight">{{ money(dashboardStats.revenue) }}</p><p class="mt-2 text-xs font-bold text-[#34955c]">{{ visibleInvoices.filter((invoice) => invoice.status === 'Paid').length }} paid <span class="font-medium text-[#94a099]">invoices</span></p></div>
            <div class="rounded-2xl border border-[#dfe8e1] bg-white p-5 shadow-soft"><div class="flex items-center justify-between"><p class="text-sm font-semibold text-[#77877d]">Outstanding</p><span class="grid h-8 w-8 place-items-center rounded-lg bg-[#fff1d5] text-[#a96c1f]"><CreditCard :size="16" /></span></div><p class="mt-5 font-display text-3xl font-extrabold tracking-tight">{{ money(dashboardStats.outstanding) }}</p><p class="mt-2 text-xs font-bold text-[#bd7a25]">{{ dashboardStats.outstandingCount }} invoices <span class="font-medium text-[#94a099]">awaiting payment</span></p></div>
            <div class="rounded-2xl border border-[#dfe8e1] bg-white p-5 shadow-soft"><div class="flex items-center justify-between"><p class="text-sm font-semibold text-[#77877d]">Paid on time</p><span class="grid h-8 w-8 place-items-center rounded-lg bg-[#e8e4f7] text-[#6e58a3]"><Check :size="16" /></span></div><p class="mt-5 font-display text-3xl font-extrabold tracking-tight">{{ dashboardStats.paidRate }}%</p><p class="mt-2 text-xs font-bold text-[#6e58a3]">Based on <span class="font-medium text-[#94a099]">current invoices</span></p></div>
            <div class="rounded-2xl border border-[#dfe8e1] bg-white p-5 shadow-soft"><div class="flex items-center justify-between"><p class="text-sm font-semibold text-[#77877d]">Active clients</p><span class="grid h-8 w-8 place-items-center rounded-lg bg-[#e4edf0] text-[#52727b]"><Users :size="16" /></span></div><p class="mt-5 font-display text-3xl font-extrabold tracking-tight">{{ dashboardStats.clients }}</p><p class="mt-2 text-xs font-bold text-[#52727b]">Unique clients <span class="font-medium text-[#94a099]">on file</span></p></div>
          </div>

          <div class="mt-7 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
            <section class="rounded-2xl border border-[#dfe8e1] bg-white p-5 shadow-soft md:p-6"><div class="flex items-start justify-between"><div><h3 class="font-display text-lg font-extrabold">Revenue overview</h3><p class="mt-1 text-sm text-[#84938b]">Paid invoice revenue by month</p></div><button @click="comingSoon('Revenue export')" class="rounded-lg p-2 text-[#829187] hover:bg-[#f3f7f3]"><MoreHorizontal :size="19" /></button></div><div class="mt-7 flex items-end gap-7"><p class="font-display text-3xl font-extrabold tracking-tight">{{ money(dashboardStats.revenue) }}</p><p class="mb-1 text-xs font-bold text-[#34955c]">{{ dashboardStats.paidRate }}% paid</p></div><div class="mt-6 flex h-44 items-end gap-3 border-b border-[#edf1ee] px-2 md:gap-6"><div v-for="bar in revenueChart" :key="bar.month" class="group flex flex-1 flex-col items-center gap-2"><div class="relative w-full max-w-[47px] rounded-t-lg bg-[#c8e7d0] transition group-hover:bg-forest" :style="{ height: `${bar.height * 1.55}px` }"><span class="absolute -top-7 left-1/2 hidden -translate-x-1/2 rounded bg-ink px-2 py-1 text-[10px] font-bold text-white group-hover:block">{{ money(bar.amount) }}</span></div><span class="text-[11px] font-semibold text-[#93a099]">{{ bar.month }}</span></div></div></section>
            <section class="rounded-2xl border border-[#dfe8e1] bg-white p-5 shadow-soft md:p-6"><div class="flex items-start justify-between"><div><h3 class="font-display text-lg font-extrabold">Quick actions</h3><p class="mt-1 text-sm text-[#84938b]">Common tasks, one click away</p></div><Sparkles :size="19" class="text-[#d4a348]" /></div><div class="mt-6 grid grid-cols-2 gap-3"><button @click="showModal = true" class="flex flex-col items-start gap-4 rounded-xl border border-[#dce9de] bg-[#f5fbf6] p-4 text-left transition hover:border-forest hover:bg-[#eaf6ed]"><span class="grid h-9 w-9 place-items-center rounded-lg bg-forest text-white"><FilePlus2 :size="18" /></span><span><strong class="block text-sm">Create invoice</strong><small class="mt-1 block text-xs text-[#84938b]">Start from scratch</small></span></button><button @click="showClientModal = true" class="flex flex-col items-start gap-4 rounded-xl border border-[#e5e5ec] bg-[#faf9fd] p-4 text-left transition hover:border-[#7b69ad] hover:bg-[#f4f1fb]"><span class="grid h-9 w-9 place-items-center rounded-lg bg-[#e9e2f7] text-[#7359a9]"><Users :size="18" /></span><span><strong class="block text-sm">Add a client</strong><small class="mt-1 block text-xs text-[#84938b]">Grow your list</small></span></button><button @click="comingSoon('Payment link')" class="flex flex-col items-start gap-4 rounded-xl border border-[#e8e2d6] bg-[#fffbf2] p-4 text-left transition hover:border-[#d09b4a]"><span class="grid h-9 w-9 place-items-center rounded-lg bg-[#fbeac3] text-[#9a671f]"><CreditCard :size="18" /></span><span><strong class="block text-sm">Payment link</strong><small class="mt-1 block text-xs text-[#84938b]">Get paid online</small></span></button><button @click="comingSoon('Download report')" class="flex flex-col items-start gap-4 rounded-xl border border-[#dfebee] bg-[#f4fafb] p-4 text-left transition hover:border-[#5a8a96]"><span class="grid h-9 w-9 place-items-center rounded-lg bg-[#dcecf0] text-[#52727b]"><ArrowDownToLine :size="18" /></span><span><strong class="block text-sm">Download report</strong><small class="mt-1 block text-xs text-[#84938b]">Monthly summary</small></span></button></div></section>
          </div>

          <section class="mt-7 overflow-hidden rounded-2xl border border-[#dfe8e1] bg-white shadow-soft"><div class="flex flex-wrap items-center justify-between gap-4 border-b border-[#e8eee9] p-5 md:p-6"><div><h3 class="font-display text-lg font-extrabold">Recent invoices</h3><p class="mt-1 text-sm text-[#84938b]">Keep an eye on what needs your attention</p></div><button @click="activeView = 'Invoices'" class="text-sm font-bold text-forest hover:underline">View all invoices</button></div><div class="flex flex-wrap gap-3 border-b border-[#e8eee9] p-4 md:p-5"><div class="relative min-w-[220px] flex-1"><Search :size="17" class="absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa79f]" /><input v-model="searchQuery" placeholder="Search invoices or clients..." class="w-full rounded-xl border border-[#dfe8e1] bg-[#fbfcfb] py-2.5 pl-10 pr-3 text-sm outline-none transition placeholder:text-[#a0aaa4] focus:border-forest" /></div><button @click="comingSoon('Invoice filters')" class="flex items-center gap-2 rounded-xl border border-[#dfe8e1] px-3 py-2.5 text-sm font-semibold text-[#67776d] hover:bg-[#f6f9f6]"><Filter :size="16" /> Filter</button></div><div class="overflow-x-auto"><table class="w-full min-w-[700px] text-left"><thead><tr class="border-b border-[#edf1ee] text-[11px] font-bold uppercase tracking-[.14em] text-[#99a69f]"><th class="px-6 py-4">Invoice</th><th class="px-4 py-4">Issue date</th><th class="px-4 py-4">Due date</th><th class="px-4 py-4">Amount</th><th class="px-4 py-4">Status</th><th class="px-6 py-4"></th></tr></thead><tbody><tr v-for="invoice in filteredInvoices" :key="invoice.id" class="border-b border-[#f0f3f1] last:border-0 hover:bg-[#fbfdfb]"><td class="px-6 py-4"><div class="flex items-center gap-3"><div :class="invoice.color" class="grid h-9 w-9 place-items-center rounded-full text-[11px] font-extrabold">{{ invoice.initials }}</div><div><p class="text-sm font-bold">{{ invoice.client }}</p><p class="mono mt-0.5 text-[11px] text-[#9aa69f]">{{ invoice.id }}</p></div></div></td><td class="px-4 py-4 text-sm text-[#718077]">{{ invoice.date }}</td><td class="px-4 py-4 text-sm text-[#718077]">{{ invoice.due }}</td><td class="px-4 py-4 text-sm font-extrabold">{{ money(invoice.amount) }}</td><td class="px-4 py-4"><span :class="{ 'bg-[#e5f5e8] text-[#31804d]': invoice.status === 'Paid', 'bg-[#fff2d8] text-[#a66b1d]': invoice.status === 'Pending', 'bg-[#fbe5e0] text-[#ad5947]': invoice.status === 'Overdue', 'bg-[#edf0f1] text-[#68777c]': invoice.status === 'Draft' }" class="rounded-full px-2.5 py-1 text-xs font-bold">{{ invoice.status }}</span></td><td class="px-6 py-4 text-right"><button @click="openDetails(invoice)" class="rounded-lg p-2 text-[#9aa69f] hover:bg-[#eff5f0] hover:text-forest"><MoreHorizontal :size="18" /></button></td></tr><tr v-if="!filteredInvoices.length"><td colspan="6" class="px-6 py-10 text-center text-sm text-[#84938b]">No invoices match your search.</td></tr></tbody></table></div></section>
          <p class="mt-8 text-center text-xs font-semibold text-[#a2ada6]">Ledgerly keeps your work tidy, so you can focus on the work that matters.</p>
        </div>
      </div>
    </main>

    <button @click="showModal = true" class="fixed bottom-5 right-5 grid h-14 w-14 place-items-center rounded-full bg-forest text-white shadow-xl sm:hidden"><Plus :size="24" /></button>
    <Transition enter-active-class="transition duration-300 ease-out" enter-from-class="translate-y-3 opacity-0" enter-to-class="translate-y-0 opacity-100" leave-active-class="transition duration-200 ease-in" leave-from-class="translate-y-0 opacity-100" leave-to-class="translate-y-3 opacity-0"><div v-if="toast" :class="{ 'border-[#c9e8d0] bg-white': toastType === 'success', 'border-[#f1c8bd] bg-[#fff9f7]': toastType === 'error', 'border-[#d9d2ee] bg-[#fbfaff]': toastType === 'info' }" class="fixed bottom-6 right-6 z-50 w-[min(90vw,380px)] overflow-hidden rounded-2xl border p-4 shadow-xl"><div class="flex items-start gap-3"><span :class="{ 'bg-[#e5f5e8] text-[#31804d]': toastType === 'success', 'bg-[#fbe5e0] text-[#ad5947]': toastType === 'error', 'bg-[#e9e2f7] text-[#7359a9]': toastType === 'info' }" class="grid h-9 w-9 shrink-0 place-items-center rounded-xl"><CheckCircle2 v-if="toastType === 'success'" :size="18" /><X v-else-if="toastType === 'error'" :size="18" /><CircleHelp v-else :size="18" /></span><div class="min-w-0 flex-1"><p :class="{ 'text-[#24643b]': toastType === 'success', 'text-[#9f4e3e]': toastType === 'error', 'text-[#654c99]': toastType === 'info' }" class="text-sm font-extrabold">{{ toastType === 'success' ? 'All set' : toastType === 'error' ? 'Something went wrong' : 'Heads up' }}</p><p class="mt-0.5 text-sm leading-5 text-[#66766d]">{{ toast }}</p></div><button @click="toast = ''" class="rounded-lg p-1 text-[#9aa79f] hover:bg-[#eef3ef]" aria-label="Close notification"><X :size="16" /></button></div><div :class="{ 'bg-[#4ba267]': toastType === 'success', 'bg-[#d8755d]': toastType === 'error', 'bg-[#8b73bd]': toastType === 'info' }" class="mt-3 h-1 origin-left animate-[snackbar-progress_3.6s_linear_forwards] rounded-full"></div></div></Transition>

    <div v-if="showModal" class="fixed inset-0 z-40 overflow-y-auto bg-[#102319]/35 p-4 backdrop-blur-sm" @click.self="showModal = false"><div class="mx-auto my-4 w-full max-w-4xl rounded-3xl bg-white p-6 shadow-2xl md:p-8"><div class="flex items-start justify-between"><div><p class="mb-1 text-xs font-bold uppercase tracking-[.16em] text-forest">New invoice</p><h2 class="font-display text-3xl font-extrabold tracking-tight">Build an invoice</h2><p class="mt-1 text-sm text-[#84938b]">Add your client, invoice details, and the services you provided.</p></div><button @click="showModal = false" class="rounded-xl p-2 text-[#84938b] hover:bg-[#f1f5f2]"><X :size="19" /></button></div><form @submit.prevent="createInvoice" class="mt-8 space-y-8"><section><h3 class="font-display text-xl font-extrabold">Client details <span class="font-normal text-[#9aa79f]">(Bill to)</span></h3><div class="mt-4 grid gap-4 md:grid-cols-2"><label class="block"><span class="mb-1.5 block text-sm font-bold">Client name</span><input v-model="form.client" required placeholder="e.g. James Cantelupe" class="w-full rounded-xl border border-[#dce6df] px-4 py-3 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Client address / location</span><input v-model="form.address" placeholder="e.g. Texas, USA" class="w-full rounded-xl border border-[#dce6df] px-4 py-3 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Client email</span><input v-model="form.email" type="email" placeholder="hello@client.com" class="w-full rounded-xl border border-[#dce6df] px-4 py-3 text-sm outline-none focus:border-forest" /></label></div></section><section><h3 class="font-display text-xl font-extrabold">Invoice details</h3><div class="mt-4 grid gap-4 md:grid-cols-4"><label class="block"><span class="mb-1.5 block text-sm font-bold">Invoice number</span><input :value="`INV-${Date.now().toString().slice(-6)}`" disabled class="w-full rounded-xl border border-[#dce6df] bg-[#f7faf8] px-4 py-3 text-sm text-[#718077]" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Date of issue</span><input v-model="form.issueDate" required type="date" class="w-full rounded-xl border border-[#dce6df] px-4 py-3 text-sm outline-none focus:border-forest" /></label><label class="block md:col-span-1"><span class="mb-1.5 block text-sm font-bold">Billing period</span><input v-model="form.billingPeriod" placeholder="July 1 – July 10, 2026" class="w-full rounded-xl border border-[#dce6df] px-4 py-3 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Currency</span><select v-model="form.currency" class="w-full rounded-xl border border-[#dce6df] bg-white px-4 py-3 text-sm outline-none focus:border-forest"><option>USD</option><option>PHP</option><option>EUR</option><option>GBP</option></select></label></div></section><section><div class="flex items-end justify-between gap-4"><div><h3 class="font-display text-xl font-extrabold">Service breakdown</h3><p class="mt-1 text-sm text-[#84938b]">Add each service or product as a separate line.</p></div><button type="button" @click="addInvoiceItem" class="flex items-center gap-2 rounded-xl bg-[#eef6ef] px-3 py-2 text-sm font-bold text-forest hover:bg-[#e1f0e3]"><Plus :size="16" /> Add item</button></div><div class="mt-4 overflow-hidden rounded-2xl border border-[#dce6df]"><div class="hidden grid-cols-[1fr_110px_140px_44px] gap-3 bg-[#f0f5f1] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#718077] md:grid"><span>Description of service</span><span>Qty</span><span>Rate</span><span></span></div><div v-for="(item, index) in form.items" :key="index" class="grid gap-3 border-b border-[#edf1ee] p-4 last:border-0 md:grid-cols-[1fr_110px_140px_44px] md:items-center md:border-b md:p-3"><input v-model="item.description" required placeholder="Website design" class="rounded-xl border border-[#dce6df] px-3 py-2.5 text-sm outline-none focus:border-forest" /><input v-model="item.quantity" required type="number" min="1" placeholder="1" class="rounded-xl border border-[#dce6df] px-3 py-2.5 text-sm outline-none focus:border-forest" /><input v-model="item.rate" required type="number" min="0" placeholder="0.00" class="rounded-xl border border-[#dce6df] px-3 py-2.5 text-sm outline-none focus:border-forest" /><button type="button" @click="removeInvoiceItem(index)" class="justify-self-end rounded-lg p-2 text-[#ad5947] hover:bg-[#fff3f0]" aria-label="Remove item"><Trash2 :size="17" /></button></div></div><div class="mt-4 flex justify-end"><div class="flex items-center gap-6 rounded-xl bg-[#f5faf6] px-4 py-3"><span class="text-sm font-bold text-[#718077]">Invoice total</span><strong class="font-display text-2xl font-extrabold text-forest">{{ money(invoiceTotal) }}</strong></div></div></section><section><div class="grid gap-4 md:grid-cols-2"><label class="block"><span class="mb-1.5 block text-sm font-bold">Due date</span><input v-model="form.due" required type="date" class="w-full rounded-xl border border-[#dce6df] px-4 py-3 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Notes</span><input v-model="form.notes" placeholder="Thank you for your business." class="w-full rounded-xl border border-[#dce6df] px-4 py-3 text-sm outline-none focus:border-forest" /></label></div></section><div class="flex flex-wrap justify-end gap-3 border-t border-[#edf1ee] pt-6"><button type="button" @click="showModal = false" class="rounded-xl px-5 py-3 text-sm font-bold text-[#6c7b72] hover:bg-[#f4f7f4]">Cancel</button><button type="submit" class="rounded-xl bg-forest px-6 py-3 text-sm font-bold text-white hover:bg-[#163b2d]">Save draft invoice</button></div></form></div></div>

    <div v-if="false && showDetails && selectedInvoice" class="fixed inset-0 z-40 grid place-items-center bg-[#102319]/35 p-4 backdrop-blur-sm"></div>

    <div v-if="showDetails && selectedInvoice && !editingInvoice" class="fixed inset-0 z-40 grid place-items-center bg-[#102319]/40 p-4 backdrop-blur-sm" @click.self="showDetails = false"><div class="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl"><div class="bg-forest px-6 pb-7 pt-6 text-white md:px-8"><div class="flex items-start justify-between"><div><div class="flex items-center gap-2"><span class="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider">Invoice</span><span class="text-sm text-white/60">{{ selectedInvoice.id }}</span></div><h2 class="mt-5 font-display text-3xl font-extrabold tracking-tight">{{ selectedInvoice.client }}</h2><p class="mt-1 text-sm text-white/65">Issued {{ selectedInvoice.date }} · Due {{ selectedInvoice.due }}</p></div><button @click="showDetails = false" class="rounded-xl p-2 text-white/70 hover:bg-white/10 hover:text-white"><X :size="20" /></button></div><div class="mt-7 flex flex-wrap items-end justify-between gap-4"><div><p class="text-xs font-bold uppercase tracking-[.16em] text-white/55">Total due</p><p class="mt-1 font-display text-4xl font-extrabold">{{ money(selectedInvoice.amount) }}</p></div><span :class="selectedInvoice.status === 'Paid' ? 'bg-[#bce8c6] text-[#1d6336]' : 'bg-[#ffe0a4] text-[#805318]'" class="rounded-full px-3 py-1.5 text-xs font-extrabold">{{ selectedInvoice.status }}</span></div></div><div class="p-6 md:p-8"><div class="grid gap-4 sm:grid-cols-2"><div class="rounded-2xl border border-[#e4ebe5] p-4"><p class="text-[11px] font-bold uppercase tracking-[.15em] text-[#9aa79f]">Billed to</p><p class="mt-3 text-sm font-extrabold">{{ selectedInvoice.client }}</p><p class="mt-1 text-sm text-[#718077]">{{ selectedInvoice.email }}</p></div><div class="rounded-2xl border border-[#e4ebe5] p-4"><p class="text-[11px] font-bold uppercase tracking-[.15em] text-[#9aa79f]">Payment timeline</p><div class="mt-3 flex items-center gap-2 text-sm font-bold"><span class="h-2 w-2 rounded-full bg-forest"></span> Issued {{ selectedInvoice.date }}</div><div class="mt-2 flex items-center gap-2 text-sm text-[#718077]"><span class="h-2 w-2 rounded-full bg-[#d9e3dc]"></span> Due {{ selectedInvoice.due }}</div></div></div><div class="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf1ee] pt-6"><button @click="startEditing" class="rounded-xl border border-[#dce6df] px-4 py-2.5 text-sm font-bold text-forest hover:bg-[#f2f8f3]">Edit details</button><div class="flex flex-wrap gap-2"><button @click="deleteSelectedInvoice" class="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold text-[#ad5947] hover:bg-[#fff3f0]"><Trash2 :size="16" /> Delete</button><button v-if="selectedInvoice.status !== 'Paid'" @click="markAsPaid" class="flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-bold text-white hover:bg-[#163b2d]"><CheckCircle2 :size="16" /> Mark as paid</button><span v-else class="flex items-center gap-2 rounded-xl bg-[#e5f5e8] px-4 py-2.5 text-sm font-bold text-[#31804d]"><CheckCircle2 :size="16" /> Paid</span></div></div></div></div></div>

    <div v-if="editingInvoice && selectedInvoice" class="fixed inset-0 z-50 grid place-items-center bg-[#102319]/35 p-4 backdrop-blur-sm" @click.self="editingInvoice = false"><div class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl md:p-8"><div class="flex items-start justify-between"><div><p class="mb-1 text-xs font-bold uppercase tracking-[.16em] text-forest">Edit invoice</p><h2 class="font-display text-2xl font-extrabold">{{ selectedInvoice.id }}</h2><p class="mt-1 text-sm text-[#84938b]">Update the details and save your changes.</p></div><button @click="editingInvoice = false" class="rounded-lg p-2 text-[#84938b] hover:bg-[#f1f5f2]"><X :size="18" /></button></div><form @submit.prevent="saveInvoiceDetails" class="mt-7 space-y-4"><label class="block"><span class="mb-1.5 block text-sm font-bold">Client name</span><input v-model="editForm.client" required class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Client email</span><input v-model="editForm.email" type="email" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label><div class="grid gap-4 sm:grid-cols-2"><label class="block"><span class="mb-1.5 block text-sm font-bold">Amount</span><input v-model="editForm.amount" required type="number" min="0" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Due date</span><input v-model="editForm.due" required type="date" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label></div><label class="block"><span class="mb-1.5 block text-sm font-bold">Notes</span><textarea v-model="editForm.notes" rows="3" class="w-full resize-none rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest"></textarea></label><div class="flex justify-end gap-3 border-t border-[#edf1ee] pt-5"><button type="button" @click="editingInvoice = false" class="rounded-xl px-4 py-2.5 text-sm font-bold text-[#6c7b72] hover:bg-[#f4f7f4]">Cancel</button><button type="submit" class="rounded-xl bg-forest px-5 py-2.5 text-sm font-bold text-white hover:bg-[#163b2d]">Save changes</button></div></form></div></div>

    <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="scale-95 opacity-0" enter-to-class="scale-100 opacity-100" leave-active-class="transition duration-150 ease-in" leave-from-class="scale-100 opacity-100" leave-to-class="scale-95 opacity-0"><div v-if="showDeleteConfirm && selectedInvoice" class="fixed inset-0 z-[60] grid place-items-center bg-[#102319]/40 p-4 backdrop-blur-sm" @click.self="showDeleteConfirm = false"><div class="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl md:p-7"><div class="grid h-12 w-12 place-items-center rounded-2xl bg-[#fbe5e0] text-[#ad5947]"><Trash2 :size="21" /></div><h2 class="mt-5 font-display text-xl font-extrabold">Delete this invoice?</h2><p class="mt-2 text-sm leading-6 text-[#718077]">You are about to permanently delete <strong class="text-ink">{{ selectedInvoice.id }}</strong> for {{ selectedInvoice.client }}. This action cannot be undone.</p><div class="mt-7 flex gap-3"><button @click="showDeleteConfirm = false" class="flex-1 rounded-xl border border-[#dce6df] px-4 py-3 text-sm font-bold text-[#66766d] hover:bg-[#f4f7f4]">Keep invoice</button><button @click="confirmDeleteInvoice" class="flex-1 rounded-xl bg-[#b85b47] px-4 py-3 text-sm font-bold text-white hover:bg-[#9f4e3e]">Delete invoice</button></div></div></div></Transition>
    <div v-if="showClientModal" class="fixed inset-0 z-40 grid place-items-center bg-[#102319]/35 p-4 backdrop-blur-sm" @click.self="showClientModal = false"><div class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl md:p-8"><div class="flex items-start justify-between"><div><p class="mb-1 text-xs font-bold uppercase tracking-[.16em] text-forest">New client</p><h2 class="font-display text-2xl font-extrabold">Add a client</h2><p class="mt-1 text-sm text-[#84938b]">Save a client once and reuse them on future invoices.</p></div><button @click="showClientModal = false" class="rounded-lg p-2 text-[#84938b] hover:bg-[#f1f5f2]"><X :size="18" /></button></div><form @submit.prevent="createClient" class="mt-7 space-y-4"><label class="block"><span class="mb-1.5 block text-sm font-bold">Client name</span><input v-model="clientForm.name" required placeholder="e.g. Northstar Studio" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Company <span class="font-normal text-[#9ba7a0]">(optional)</span></span><input v-model="clientForm.company" placeholder="e.g. Northstar LLC" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label><div class="grid gap-4 sm:grid-cols-2"><label class="block"><span class="mb-1.5 block text-sm font-bold">Email</span><input v-model="clientForm.email" type="email" placeholder="hello@client.com" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Phone <span class="font-normal text-[#9ba7a0]">(optional)</span></span><input v-model="clientForm.phone" type="tel" placeholder="+1 555 0100" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label></div><div class="flex justify-end gap-3 border-t border-[#edf1ee] pt-5"><button type="button" @click="showClientModal = false" class="rounded-xl px-4 py-2.5 text-sm font-bold text-[#6c7b72] hover:bg-[#f4f7f4]">Cancel</button><button type="submit" class="rounded-xl bg-forest px-5 py-2.5 text-sm font-bold text-white hover:bg-[#163b2d]">Save client</button></div></form></div></div>
  </div>
</template>
