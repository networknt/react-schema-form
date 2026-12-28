import React, { useEffect, useMemo } from 'react'
import isEqual from 'lodash/isEqual'
import omit from 'lodash/omit'
import uniq from 'lodash/uniq'
import MenuItem from '@mui/material/MenuItem'
import MuiSelect from '@mui/material/Select'
import InputLabel from '@mui/material/InputLabel'
import FormControl from '@mui/material/FormControl'
import FormHelperText from '@mui/material/FormHelperText'
import useSchemaField from './useSchemaField'
import utils from './utils'

// The enum of an object select lists the individual options, and its type often does not
// describe them, so drop the type and check each selection against the enum.
const getValidationForm = (form) => {
  const { schema } = form
  if (!schema.isObject) return form
  return {
    ...form,
    schema: form.selectProps?.multiple
      ? {
          ...omit(schema, 'enum'),
          type: 'array',
          // Separate from the schema's own items, so both apply.
          allOf: [...(schema.allOf || []), { items: { enum: schema.enum } }]
        }
      : omit(schema, 'type')
  }
}

function Select(props) {
  const {
    model,
    form,
    setDefault,
    localization: { getLocalizedString },
    form: {
      key,
      schema: { isObject, enum: values, findFn, displayFn, noLocalization }
    }
  } = props
  const validationForm = useMemo(() => getValidationForm(form), [form])
  // MUI compares objects by reference, but stored ones may be copies (e.g. parsed from
  // JSON), so swap them for the matching option. Keep values that match no option.
  const toOption = (selected) => {
    if (selected === undefined || selected === null) return selected
    const option = values.find((each) =>
      findFn ? findFn(each, selected) : isEqual(each, selected)
    )
    return option ?? selected
  }
  const toOptions = (selected) => {
    if (!form.selectProps?.multiple) return toOption(selected)
    return Array.isArray(selected) ? uniq(selected.map(toOption)) : selected
  }
  const { value, valid, error, onChangeValidate } = useSchemaField(
    { ...props, form: validationForm },
    isObject ? toOptions : undefined
  )

  useEffect(() => {
    setDefault(key, model, form, value)
  }, [])

  const onSelected = (event) => {
    if (isObject) {
      // Pass the object as the explicit value so the hook does not read it as an event.
      onChangeValidate(event, toOptions(event.target.value))
    } else {
      onChangeValidate(event, event.target.value)
    }
  }

  // MUI does not report a click on the option already shown. Report it when the model
  // holds an outdated copy, so that the user can replace it with the current option.
  const onReselected = (event, item) => {
    if (form.selectProps?.multiple || item !== value) return
    if (!isEqual(utils.selectOrSet(key, model), item)) onChangeValidate(event, item)
  }

  const getLabel = (each) => {
    if (displayFn) {
      return displayFn(each)
    }
    if (noLocalization) return each.name
    return getLocalizedString(each.name)
  }

  let menuItems = []
  if (isObject) {
    menuItems = form.schema.enum.map((item, idx) => (
      // eslint-disable-next-line react/no-array-index-key
      <MenuItem key={idx} value={item} onClick={(event) => onReselected(event, item)}>
        {getLabel(item)}
      </MenuItem>
    ))
  } else {
    menuItems = form.titleMap.map((item, idx) => (
      // eslint-disable-next-line react/no-array-index-key
      <MenuItem key={idx} value={item.value}>
        {getLabel(item)}
      </MenuItem>
    ))
  }

  return (
    <FormControl fullWidth error={!valid} {...form.otherProps}>
      <InputLabel required={form.required} {...form.labelProps}>
        {form.title && getLocalizedString(form.title)}
      </InputLabel>
      <MuiSelect
        value={
          form.selectProps?.multiple
            ? (Array.isArray(value) ? value : [])
            : (value ?? '')
        }
        placeholder={form.placeholder && getLocalizedString(form.placeholder)}
        disabled={form.readonly}
        onChange={onSelected}
        {...form.selectProps}
      >
        {menuItems}
      </MuiSelect>
      <FormHelperText {...form.helperTextProps}>
        {(error || form.description) &&
          getLocalizedString(error || form.description)}
      </FormHelperText>
    </FormControl>
  )
}

export default Select
