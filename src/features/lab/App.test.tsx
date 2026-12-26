import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import App from './App'

afterEach(cleanup)

test('empty credentials link opens the creation form and focuses its tab', () => {
  render(<App />)
  fireEvent.click(screen.getByRole('tab', { name: 'Credentials' }))
  fireEvent.click(screen.getByRole('button', { name: 'Create credential' }))
  expect(screen.getByRole('tab', { name: 'Create credential' })).toHaveFocus()
  expect(screen.getByRole('textbox', { name: 'Credential creation options (JSON)' })).toBeVisible()
})


test('the records list is independent of the authenticator selected for ceremonies', () => {
  render(<App />)
  const mode = () => screen.queryByRole('combobox', { name: /Authenticator mode/ })
  fireEvent.change(mode()!, { target: { value: 'hardware' } })
  fireEvent.click(screen.getByRole('tab', { name: 'Credentials' }))
  expect(mode()).toBeNull()
  expect(screen.getByText('No local credential records')).toBeVisible()
  fireEvent.click(screen.getByRole('tab', { name: 'Sign' }))
  expect(mode()).toHaveValue('hardware')
})
