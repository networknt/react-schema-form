import React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import SchemaForm from './SchemaForm'

function renderSelect(level, multiple = false) {
  const onModelChange = vi.fn()
  const field = multiple ? { type: 'array', items: { type: 'integer' } } : { type: 'integer' }
  render(
    <SchemaForm
      schema={{ type: 'object', properties: { level: field } }}
      form={[
        {
          key: 'level',
          type: 'select',
          selectProps: { multiple },
          titleMap: [
            { name: 'Off', value: 0 },
            { name: 'On', value: 1 }
          ]
        }
      ]}
      model={{ level }}
      onModelChange={onModelChange}
    />
  )
  return onModelChange
}

describe('Select', () => {
  it('shows the option whose value is zero', () => {
    renderSelect(0)
    expect(screen.getByRole('combobox')).toHaveTextContent('Off')
  })

  it('starts a multiple select empty when the model holds an empty string', () => {
    renderSelect('', true)
    expect(screen.getByRole('combobox')).not.toHaveTextContent(/Off|On/)
  })

  it('keeps the selected options in a multiple select', () => {
    renderSelect([0, 1], true)
    expect(screen.getByRole('combobox')).toHaveTextContent('Off, On')
  })

  it('reports the selected integer to the model', async () => {
    const user = userEvent.setup()
    const onModelChange = renderSelect(0)
    await user.click(screen.getByRole('combobox'))
    await user.click(screen.getByRole('option', { name: 'On' }))
    expect(onModelChange.mock.calls.at(-1)[1]).toBe(1)
    expect(screen.getByRole('combobox')).toHaveTextContent('On')
  })
})
