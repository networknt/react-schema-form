import React from 'react'
import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import SchemaForm from './SchemaForm'
import useSchemaField from './useSchemaField'

const levels = [
  { name: 'Off', value: 0 },
  { name: 'On', value: 1 }
]
const banks = [
  { id: 1, name: 'First' },
  { id: 2, name: 'Second' }
]

function renderField(schema, field, value, props) {
  const onModelChange = vi.fn()
  render(
    <SchemaForm
      schema={{ type: 'object', properties: { choice: schema } }}
      form={[{ key: 'choice', ...field }]}
      model={value === undefined ? {} : { choice: value }}
      onModelChange={onModelChange}
      {...props}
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

  describe('object selections restored from JSON', () => {
    const multiple = { type: 'select', selectProps: { multiple: true } }
    const byId = (each, selected) => each.id === selected.id
    const restored = (value) => JSON.parse(JSON.stringify(value))

    it.each([['deep equality', undefined], ['findFn', byId]])(
      'keeps existing selections when adding one, matched by %s',
      async (_, findFn) => {
        const onModelChange = renderField(
          { type: 'array', isObject: true, enum: banks, findFn },
          multiple,
          restored([banks[0]])
        )
        expect(screen.getByRole('combobox')).toHaveTextContent('First')
        await pick('Second')
        expect(lastValue(onModelChange)).toEqual(banks)
      }
    )

    it.each([['deep equality', undefined], ['findFn', byId]])(
      'removes a stored selection instead of duplicating it, matched by %s',
      async (_, findFn) => {
        const onModelChange = renderField(
          { type: 'array', isObject: true, enum: banks, findFn },
          multiple,
          restored(banks)
        )
        await pick('First')
        expect(lastValue(onModelChange)).toEqual([banks[1]])
      }
    )

    it('keeps a stored selection that is no longer an option', async () => {
      const retired = { id: 9, name: 'Retired' }
      const onModelChange = renderField(
        { type: 'array', isObject: true, enum: banks },
        multiple,
        [retired]
      )
      await pick('First')
      expect(lastValue(onModelChange)).toEqual([retired, banks[0]])
    })

    it('shows a stored single selection', () => {
      renderField(
        { type: 'object', isObject: true, enum: banks },
        { type: 'select' },
        restored(banks[1])
      )
      expect(screen.getByRole('combobox')).toHaveTextContent('Second')
    })
  })

  it('reports an array-valued option from a single object select', async () => {
    const pairs = [['aa', 'ab'], ['ba', 'bb']]
    const onModelChange = renderField(
      { type: 'array', isObject: true, enum: pairs, displayFn: (each) => each.join('-') },
      { type: 'select' }
    )
    await pick('aa-ab')
    expect(lastValue(onModelChange)).toEqual(['aa', 'ab'])
  })

  it.each([
    ['multiple array', 'array', { selectProps: { multiple: true } }],
    ['single object', 'object', {}],
    ['single string', 'string', {}]
  ])('accepts a valid option in a %s object select', async (_, type, extra) => {
    renderField({ type, isObject: true, enum: banks }, { type: 'select', ...extra })
    await pick('Second')
    expect(screen.getByRole('combobox', { hidden: true })).toHaveTextContent('Second')
    expect(screen.queryByText(/must (be|NOT|have)/)).not.toBeInTheDocument()
  })

  it('still rejects a multiple object selection that is not an option', async () => {
    renderField(
      { type: 'array', isObject: true, enum: banks },
      { type: 'select', selectProps: { multiple: true } },
      [{ id: 9, name: 'Retired' }]
    )
    await pick('First')
    expect(screen.getByText(/must be equal to one of the allowed values/)).toBeInTheDocument()
  })

  it.each([
    ['1', [1, '1']],
    ['false', [false, 'false']]
  ])('distinguishes radio options that share the string %s', async (_, [typed, text]) => {
    const user = userEvent.setup()
    const onModelChange = renderField(
      {},
      {
        type: 'radios',
        schema: {},
        titleMap: [{ name: 'Typed', value: typed }, { name: 'Text', value: text }]
      }
    )
    await user.click(screen.getByRole('radio', { name: 'Text' }))
    expect(lastValue(onModelChange)).toBe(text)
    expect(screen.getByRole('radio', { name: 'Text' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Typed' })).not.toBeChecked()
    await user.click(screen.getByRole('radio', { name: 'Typed' }))
    expect(lastValue(onModelChange)).toBe(typed)
    expect(screen.getByRole('radio', { name: 'Typed' })).toBeChecked()
  })

  it('still checks an integer radio stored as a string', () => {
    renderField({ type: 'integer' }, { type: 'radios', titleMap: levels }, '1')
    expect(screen.getByRole('radio', { name: 'On' })).toBeChecked()
  })

  it('reports undefined for an integer radio without a value', async () => {
    const onModelChange = renderField(
      { type: 'integer' },
      { type: 'radios', titleMap: [{ name: 'None' }, ...levels] },
      1
    )
    await userEvent.setup().click(screen.getByRole('radio', { name: 'None' }))
    expect(lastValue(onModelChange)).toBeUndefined()
  })

  it('applies items constraints to a single array-valued select', () => {
    renderField(
      {
        type: 'array',
        isObject: true,
        enum: [['aa', 'ab'], ['x']],
        items: { type: 'string', minLength: 2 },
        displayFn: (each) => each.join('-')
      },
      { type: 'select' },
      ['x'],
      { showErrors: true }
    )
    expect(screen.getByText(/must NOT have fewer than 2 characters/)).toBeInTheDocument()
  })

  it.each([
    ['single', 'object', {}, (each) => each],
    ['multiple', 'array', { selectProps: { multiple: true } }, (each) => [each]]
  ])(
    'validates an outdated object as the option it matches in a %s select',
    (_, type, extra, wrap) => {
      renderField(
        { type, isObject: true, enum: banks, findFn: (each, selected) => each.id === selected.id },
        { type: 'select', ...extra },
        wrap({ id: 2, name: 'Old name' }),
        { showErrors: true }
      )
      expect(screen.getByRole('combobox')).toHaveTextContent('Second')
      expect(screen.queryByText(/must be/)).not.toBeInTheDocument()
    }
  )

  it('does not write an empty multiple object select to the model on mount', () => {
    const onModelChange = renderField(
      { type: 'array', isObject: true, enum: banks },
      { type: 'select', selectProps: { multiple: true } }
    )
    expect(onModelChange).not.toHaveBeenCalled()
  })

  describe('object-valued radios', () => {
    const options = banks.map((bank) => ({ name: bank.name, value: bank }))

    it('checks the option equal to a restored object', () => {
      renderField(
        { type: 'object' },
        { type: 'radios', titleMap: options },
        JSON.parse(JSON.stringify(banks[1]))
      )
      expect(screen.getByRole('radio', { name: 'Second' })).toBeChecked()
      expect(screen.getByRole('radio', { name: 'First' })).not.toBeChecked()
    })

    it('checks nothing when the stored object is not an option', () => {
      renderField({ type: 'object' }, { type: 'radios', titleMap: options }, { id: 9 })
      screen.getAllByRole('radio').forEach((radio) => expect(radio).not.toBeChecked())
    })
  })

  describe('reselecting the option already shown', () => {
    const only = [banks[1]]
    const schema = {
      type: 'object',
      isObject: true,
      enum: only,
      findFn: (each, selected) => each.id === selected.id
    }

    it('replaces an outdated stored object', async () => {
      const onModelChange = renderField(schema, { type: 'select' }, { id: 2, name: 'Old name' })
      expect(onModelChange).not.toHaveBeenCalled()
      await pick('Second')
      expect(onModelChange).toHaveBeenCalledTimes(1)
      expect(lastValue(onModelChange)).toBe(only[0])
    })

    it('replaces an outdated stored object from the keyboard', async () => {
      const onModelChange = renderField(schema, { type: 'select' }, { id: 2, name: 'Old name' })
      const user = userEvent.setup()
      await user.tab()
      await user.keyboard('{Enter}')
      await user.keyboard('{Enter}')
      expect(onModelChange).toHaveBeenCalledTimes(1)
      expect(lastValue(onModelChange)).toBe(only[0])
    })

    it('does nothing when the stored object is current', async () => {
      const onModelChange = renderField(schema, { type: 'select' }, { ...only[0] })
      await pick('Second')
      expect(onModelChange).not.toHaveBeenCalled()
    })

    it('reports a different option once', async () => {
      const onModelChange = renderField(
        { ...schema, enum: banks },
        { type: 'select' },
        { id: 2, name: 'Old name' }
      )
      await pick('First')
      expect(onModelChange).toHaveBeenCalledTimes(1)
      expect(lastValue(onModelChange)).toBe(banks[0])
    })
  })

  it('keeps an existing items enum on a multiple object select', async () => {
    renderField(
      { type: 'array', isObject: true, enum: banks, items: { enum: [banks[0]] } },
      { type: 'select', selectProps: { multiple: true } }
    )
    await pick('Second')
    expect(screen.getByText(/must be equal to one of the allowed values/)).toBeInTheDocument()
  })

  describe('useSchemaField normalize', () => {
    const props = {
      form: { key: ['choice'], schema: { type: 'string', enum: ['a'] } },
      model: { choice: 'A' },
      showErrors: true,
      onChange: () => {}
    }

    it('updates the value and validation when normalize changes', () => {
      const { result, rerender } = renderHook(
        ({ normalize }) => useSchemaField(props, normalize),
        { initialProps: { normalize: (value) => value } }
      )
      expect(result.current).toMatchObject({ value: 'A', valid: false })
      rerender({ normalize: (value) => value.toLowerCase() })
      expect(result.current).toMatchObject({ value: 'a', valid: true })
    })

    it('accepts an inline normalize that returns a new object each time', () => {
      let renders = 0
      const { result } = renderHook(() => {
        renders += 1
        return useSchemaField(props, (value) => [value])
      })
      expect(result.current.value).toEqual(['A'])
      expect(renders).toBeLessThan(5)
    })

    it('never passes the previous model value to a new normalize', () => {
      const seen = []
      const { result, rerender } = renderHook(
        ({ model, normalize }) => useSchemaField({ ...props, model }, normalize),
        { initialProps: { model: { choice: 'old' }, normalize: (value) => value } }
      )
      rerender({
        model: { choice: 'new' },
        normalize: (value) => {
          seen.push(value)
          return value
        }
      })
      expect(result.current.value).toBe('new')
      expect(new Set(seen)).toEqual(new Set(['new']))
    })

    it('keeps an edit from an older callback when the parent keeps its model', () => {
      const { result, rerender } = renderHook(
        ({ errorText }) => useSchemaField({ ...props, errorText }),
        { initialProps: { errorText: undefined } }
      )
      const { onChangeValidate } = result.current
      rerender({ errorText: 'From parent' })
      act(() => onChangeValidate(null, 'a'))
      expect(result.current).toMatchObject({ value: 'a', valid: true, error: null })
      rerender({ errorText: 'Another' })
      expect(result.current).toMatchObject({ value: 'A', valid: false })
    })
  })

  it('switches an object select to a new schema and model together', () => {
    const formFor = (options, findFn, choice) => (
      <SchemaForm
        schema={{
          type: 'object',
          properties: {
            choice: { type: 'object', isObject: true, enum: options, findFn, displayFn: (each) => each.label }
          }
        }}
        form={[{ key: 'choice', type: 'select' }]}
        model={{ choice }}
        onModelChange={() => {}}
      />
    )
    const { rerender } = render(
      formFor([{ id: 1, label: 'Flat' }], (each, stored) => each.id === stored.id, { id: 1 })
    )
    expect(screen.getByRole('combobox')).toHaveTextContent('Flat')
    rerender(
      formFor(
        [{ bank: { id: 2 }, label: 'Nested' }],
        (each, stored) => each.bank.id === stored.bank.id,
        { bank: { id: 2 } }
      )
    )
    expect(screen.getByRole('combobox')).toHaveTextContent('Nested')
  })
})
