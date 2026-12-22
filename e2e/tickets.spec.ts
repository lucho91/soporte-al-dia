import { randomUUID } from 'node:crypto'
import { expect, test, type Locator, type Page, type Route } from '@playwright/test'
import { pageSize, type Ticket, type TicketPage } from '@soporte-al-dia/contracts'

const ticketsPath = /\/api\/tickets(?:\?.*)?$/
const statusPath = /\/api\/tickets\/[^/]+\/status$/

function ticketFixture(title: string, values: Partial<Ticket> = {}): Ticket {
  return {
    id: randomUUID(),
    title,
    channel: 'email',
    priority: 'medium',
    reference: null,
    status: 'open',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...values,
  }
}

function ticketPage(items: Ticket[], page = 1, total = items.length): TicketPage {
  return { items, total, page, pageSize }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

async function tabTo(page: Page, control: Locator) {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    if (await control.evaluate((element) => element === document.activeElement)) {
      return
    }
    await page.keyboard.press('Tab')
  }
  await expect(control).toBeFocused()
}

function ticketRow(page: Page, title: string) {
  return page.getByRole('listitem').filter({ has: page.getByText(title, { exact: true }) })
}

async function search(page: Page, title: string) {
  const searchBox = page.getByLabel('Buscar por título')
  await searchBox.fill(title)
  await searchBox.press('Enter')
}

test('crea, busca y resuelve un ticket real solo con el teclado', async ({ page }) => {
  const title = `Demo teclado ${randomUUID()}`
  await page.goto('/')

  const titleField = page.getByLabel('Título', { exact: true })
  await tabTo(page, titleField)
  await page.keyboard.insertText(title)

  const createButton = page.getByRole('button', { name: 'Crear ticket', exact: true })
  await tabTo(page, createButton)
  const created = page.waitForResponse((response) =>
    ticketsPath.test(response.url()) && response.request().method() === 'POST',
  )
  await page.keyboard.press('Enter')
  expect((await created).status()).toBe(201)

  const searchBox = page.getByLabel('Buscar por título')
  await tabTo(page, searchBox)
  await expect(searchBox).toBeFocused()
  await expect(searchBox).toHaveCSS('outline-style', 'solid')
  const searched = page.waitForResponse((response) =>
    ticketsPath.test(response.url()) &&
    response.request().method() === 'GET' &&
    new URL(response.url()).searchParams.get('q') === title,
  )
  await page.keyboard.insertText(title)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL((url) => url.searchParams.get('q') === title)
  expect((await searched).status()).toBe(200)

  const row = ticketRow(page, title)
  await expect(row.getByText('Abierto', { exact: true })).toBeVisible()

  const start = row.getByRole('button', { name: 'Pasar a En progreso' })
  await tabTo(page, start)
  const started = page.waitForResponse((response) =>
    statusPath.test(response.url()) && response.request().method() === 'PATCH',
  )
  await page.keyboard.press('Enter')
  expect((await started).status()).toBe(200)
  await expect(row.getByText('En progreso', { exact: true })).toBeVisible()

  const resolve = row.getByRole('button', { name: 'Marcar como resuelto' })
  await expect(resolve).toBeEnabled()
  await tabTo(page, resolve)
  const resolved = page.waitForResponse((response) =>
    statusPath.test(response.url()) && response.request().method() === 'PATCH',
  )
  await page.keyboard.press('Enter')
  expect((await resolved).status()).toBe(200)
  await expect(row.getByText('Resuelto', { exact: true })).toBeVisible()

  await page.reload()
  await expect(row.getByText('Resuelto', { exact: true })).toBeVisible()
})

test('muestra el mismo mensaje de validación que la API', async ({ page, request }) => {
  const response = await request.post('/api/tickets', {
    data: { title: 'A', channel: 'email', priority: 'medium' },
  })
  expect(response.status()).toBe(400)
  const error: { errors: Record<string, string> } = await response.json()
  expect(error.errors.title).toBe('El título debe tener al menos 3 caracteres.')

  let formPosts = 0
  await page.route(ticketsPath, async (route) => {
    if (route.request().method() === 'POST') {
      formPosts += 1
    }
    await route.continue()
  })
  await page.goto('/')
  const title = page.getByLabel('Título', { exact: true })
  await title.fill('A')
  await page.getByRole('button', { name: 'Crear ticket', exact: true }).click()
  await expect(page.getByText(error.errors.title, { exact: true })).toBeVisible()
  expect(formPosts).toBe(0)
})

test('revierte el avance optimista después de un HTTP 500', async ({ page }) => {
  const ticket = ticketFixture('Revisar el acceso al portal')
  await page.route(ticketsPath, (route) => route.fulfill({ json: ticketPage([ticket]) }))

  const intercepted = deferred<Route>()
  await page.route(statusPath, (route) => intercepted.resolve(route))
  await page.goto('/')

  const row = ticketRow(page, ticket.title)
  await expect(row.getByText('Abierto', { exact: true })).toBeVisible()
  await row.getByRole('button', { name: 'Pasar a En progreso' }).click()
  const patch = await intercepted.promise
  expect(patch.request().method()).toBe('PATCH')
  expect(patch.request().postDataJSON()).toEqual({
    expectedStatus: 'open',
    status: 'in_progress',
  })
  await expect(row.getByText('En progreso', { exact: true })).toBeVisible()

  await patch.fulfill({ status: 500, json: { message: 'Error de prueba' } })
  await expect(page.getByRole('alert')).toContainText('Se restauró el estado anterior.')
  await expect(row.getByText('Abierto', { exact: true })).toBeVisible()
  await expect(row.getByRole('button', { name: 'Pasar a En progreso' })).toBeEnabled()
})

test('reproduce filtros y página al abrir un enlace y usar Atrás', async ({ page }) => {
  const firstPage = Array.from({ length: pageSize }, (_, index) =>
    ticketFixture(`Solicitud por correo ${index + 1}`),
  )
  const lastTicket = ticketFixture('Última solicitud por correo')
  const whatsappTicket = ticketFixture('Solicitud por WhatsApp', { channel: 'whatsapp' })
  await page.route(ticketsPath, async (route) => {
    const params = new URL(route.request().url()).searchParams
    const pageNumber = Number(params.get('page') ?? '1')
    let payload = ticketPage([])
    if (params.get('status') === 'open') {
      if (params.get('channel') === 'email') {
        const items = pageNumber === 2 ? [lastTicket] : firstPage
        payload = ticketPage(items, pageNumber, pageSize + 1)
      }
      if (params.get('channel') === 'whatsapp' && pageNumber === 1) {
        payload = ticketPage([whatsappTicket])
      }
    }
    await route.fulfill({ json: payload })
  })

  await page.goto('/?status=open&channel=email&page=2')
  const channel = page.getByLabel('Filtrar por canal')
  await expect(page.getByLabel('Filtrar por estado')).toHaveValue('open')
  await expect(channel).toHaveValue('email')
  await expect(ticketRow(page, lastTicket.title)).toBeVisible()

  await page.getByRole('button', { name: 'Página anterior' }).click()
  await expect(page).toHaveURL((url) => Number(url.searchParams.get('page') ?? '1') === 1)
  await expect(ticketRow(page, firstPage[0].title)).toBeVisible()

  await page.goBack()
  await expect(page).toHaveURL((url) => url.searchParams.get('page') === '2')
  await expect(ticketRow(page, lastTicket.title)).toBeVisible()

  await channel.selectOption('whatsapp')
  await expect(page).toHaveURL((url) =>
    url.searchParams.get('channel') === 'whatsapp' &&
    url.searchParams.get('status') === 'open' &&
    Number(url.searchParams.get('page') ?? '1') === 1,
  )
  await expect(ticketRow(page, whatsappTicket.title)).toBeVisible()

  await page.goBack()
  await expect(channel).toHaveValue('email')
  await expect(ticketRow(page, lastTicket.title)).toBeVisible()
})

test('conserva la búsqueda reciente cuando la respuesta anterior llega al final', async ({ page }) => {
  const oldTicket = ticketFixture('Resultado anterior')
  const newTicket = ticketFixture('Resultado vigente')
  const oldRequest = deferred<Route>()
  await page.route(ticketsPath, async (route) => {
    const query = new URL(route.request().url()).searchParams.get('q')
    if (query === 'anterior') {
      oldRequest.resolve(route)
      return
    }
    const items = query === 'vigente' ? [newTicket] : []
    await route.fulfill({ json: ticketPage(items) })
  })

  await page.goto('/')
  await search(page, 'anterior')
  const delayedRoute = await oldRequest.promise
  await search(page, 'vigente')
  await expect(ticketRow(page, newTicket.title)).toBeVisible()

  const oldResponseCompleted = page.waitForEvent('requestfinished', {
    predicate: (request) => new URL(request.url()).searchParams.get('q') === 'anterior',
  })
  await delayedRoute.fulfill({ json: ticketPage([oldTicket]) })
  await oldResponseCompleted
  await page.evaluate(() =>
    new Promise<void>((resolve) => {
      // Let the browser process the completed fetch and paint the resulting React update.
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    }),
  )

  await expect(page).toHaveURL((url) => url.searchParams.get('q') === 'vigente')
  await expect(ticketRow(page, newTicket.title)).toBeVisible()
  await expect(ticketRow(page, oldTicket.title)).toHaveCount(0)
})

test('muestra carga, error recuperable y resultados vacíos', async ({ page }) => {
  const firstRequest = deferred<Route>()
  let attempts = 0
  await page.route(ticketsPath, async (route) => {
    attempts += 1
    if (attempts === 1) {
      firstRequest.resolve(route)
      return
    }
    await route.fulfill({ json: ticketPage([]) })
  })

  await page.goto('/')
  const delayedRoute = await firstRequest.promise
  await expect(page.getByText('Cargando tickets…', { exact: true })).toBeVisible()
  await delayedRoute.fulfill({ status: 500, json: { message: 'Error de prueba' } })
  await expect(page.getByText('No pudimos cargar los tickets.', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Reintentar' }).click()
  await expect(page.getByText('No se encontraron tickets.', { exact: true })).toBeVisible()
})
