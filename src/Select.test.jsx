import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import SchemaForm from './SchemaForm'

describe('Select', () => {
  it('shows the option whose value is zero', () => {
    render(
      <SchemaForm
        schema={{
          type: 'object',
          properties: {
            level: { title: 'Level', type: 'integer' }
          }
        }}
        form={[
          {
            key: 'level',
            type: 'select',
            titleMap: [
              { name: 'Off', value: 0 },
              { name: 'On', value: 1 }
            ]
          }
        ]}
        model={{ level: 0 }}
        onModelChange={() => {}}
      />
    )

    expect(screen.getByRole('combobox')).toHaveTextContent('Off')
  })
})
