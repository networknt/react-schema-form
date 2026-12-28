import React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import SchemaForm from './SchemaForm'

const levels = [
  { name: 'Off', value: 0 },
  { name: 'On', value: 1 }
]
const banks = [
  { id: 1, name: 'First' },
  { id: 2, name: 'Second' }
]

function renderField(schema, field, value) {
  const onModelChange = vi.fn()
  render(
    <SchemaForm
      schema={{ type: 'object', properties: { choice: schema } }}
      form={[{ key: 'choice', ...field }]}
      model={value === undefined ? {} : { choice: value }}
      onModelChange={onModelChange}
    />
  )
  return onModelChange
}

async function pick(name) {
  const user = userEvent.setup()
  await user.click(screen.getByRole('combobox'))
  await user.click(screen.getByRole('option', { name }))
}

const lastValue = (onModelChange) => onModelChange.mock.calls.at(-1)[1]

describe('choice fields', () => {
  it.each(['string', 'object'])(
    'reports the chosen object from a %s object select',
    async (type) => {
      const onModelChange = renderField(
        { type, isObject: true, enum: banks },
        { type: 'select' }
      )
      await pick('Second')
      expect(lastValue(onModelChange)).toBe(banks[1])
      expect(
        screen.getByRole('combobox', { hidden: true })
      ).toHaveTextContent('Second')
    }
  )

  it('reports every chosen object from a multiple object select', async () => {
    const onModelChange = renderField(
      { type: 'array', isObject: true, enum: banks },
      { type: 'select', selectProps: { multiple: true } },
      [banks[0]]
    )
    await pick('Second')
    expect(lastValue(onModelChange)).toEqual(banks)
  })

  it('uses findFn for each chosen object', async () => {
    const onModelChange = renderField(
      {
        type: 'array',
        isObject: true,
        enum: banks,
        findFn: (each, selected) => each.id === selected.id
      },
      { type: 'select', selectProps: { multiple: true } },
      []
    )
    await pick('First')
    expect(lastValue(onModelChange)).toEqual([banks[0]])
  })

  it('reports undefined for an integer option without a value', async () => {
    const onModelChange = renderField(
      { type: 'integer' },
      { type: 'select', titleMap: [{ name: 'None' }, ...levels] },
      1
    )
    await pick('None')
    expect(onModelChange).toHaveBeenCalledTimes(1)
    expect(lastValue(onModelChange)).toBeUndefined()
  })

  it('reports the chosen values from a string multiselect', async () => {
    const onModelChange = renderField(
      { type: 'string' },
      { type: 'multiselect', titleMap: levels }
    )
    await pick('On')
    expect(lastValue(onModelChange)).toEqual([1])
  })

  it.each([
    ['integer', levels, 1, 'Off', 0],
    ['boolean', [{ name: 'Yes', value: true }, { name: 'No', value: false }], true, 'No', false],
    ['string', [{ name: 'A', value: 'a' }, { name: 'B', value: 'b' }], 'a', 'B', 'b']
  ])(
    'keeps the %s type of a radio option',
    async (type, titleMap, initial, name, expected) => {
      const onModelChange = renderField({ type }, { type: 'radios', titleMap }, initial)
      await userEvent.setup().click(screen.getByRole('radio', { name }))
      expect(lastValue(onModelChange)).toBe(expected)
      expect(screen.getByRole('radio', { name })).toBeChecked()
    }
  )

  it('shows the dynaselect option whose value is zero', () => {
    renderField(
      { type: 'integer' },
      { type: 'dynaselect', options: [{ id: 0, label: 'Off' }, { id: 1, label: 'On' }] },
      0
    )
    expect(screen.getByRole('combobox')).toHaveValue('Off')
  })
})
