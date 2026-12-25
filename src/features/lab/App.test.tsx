import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import App from './App'

afterEach(cleanup)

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
