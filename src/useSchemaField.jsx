import { useState, useEffect, useMemo, useRef } from 'react'
import utils from './utils'

const defaultValue = (props) => {
    // check if there is a value in the model, if there is, display it. Otherwise, check if
    // there is a default value, display it.
    let value
    if (props.form && props.form.key)
        value = utils.selectOrSet(props.form.key, props.model)

    // check if there is a default value
    if (value === undefined) {
        if (props.form.default !== undefined) {
            value = props.form.default
        } else if (props.form.schema && props.form.schema.default !== undefined) {
            value = props.form.schema.default
        }
    }
    return value
}

const getFieldState = ({ value: rawValue, edited, validation }, props, normalize) => {
    const { errorText, form, showErrors } = props
    const value = normalize ? normalize(rawValue) : rawValue
    if (!edited && !showErrors) {
        return {
            value,
            valid: true,
            error: ''
        }
    }

    const { valid, error } = validation || utils.validate(form, edited ? value : value ?? undefined)
    const validationError = valid ? null : error
    return {
        value,
        valid,
        // The parent's error describes the model, so it does not apply to a new edit.
        error: edited ? validationError : validationError || errorText
    }
}

/**
 * A hook that provides the logic for form fields.
 * It manages the field value, validation state, and provide an onChange handler.
 * 
 * @param {Object} props Component props 
 * @param {Function} [normalize] Maps the stored value to the one to display and validate
 * @returns {Object} { value, valid, error, onChangeValidate }
 */
export default function useSchemaField(props, normalize) {
    const { form, onChange } = props
    // The value from the props. A new object each time they change, which drops any edit.
    const source = useMemo(
        () => ({ value: defaultValue(props) }),
        [props.model, props.form, props.showErrors, props.errorText]
    )
    // Lets a callback kept from an earlier render (e.g. a file reader) edit the current source.
    const sourceRef = useRef(source)
    useEffect(() => {
        sourceRef.current = source
    }, [source])
    const [edit, setEdit] = useState(null)

    // Derived while rendering, so that normalize never sees a value from older props.
    const state = useMemo(() => {
        const edited = edit !== null && edit.source === source
        const input = edited
            ? {
                value: edit.value,
                edited,
                // Checked when the edit was made, unless normalize has changed since.
                validation: edit.normalize === normalize ? edit.validation : undefined
            }
            : { value: source.value, edited }
        return getFieldState(input, props, normalize)
    }, [edit, source, normalize])

    const onChangeValidate = (e, v) => {
        let value = null
        const type = form.schema ? form.schema.type : form.type
        if (v !== undefined) {
            value = v
        } else {
            switch (type) {
                case 'integer':
                case 'number': {
                    // Accept either a raw value or a change event.
                    value = e?.target ? e.target.value : e
                    break
                }
                case 'boolean':
                    value = e.target.checked
                    break
                case 'array':
                    value = e
                    break
                case 'object':
                    if (form.type === 'date') {
                        if (e.target.value.length > 0) {
                            value = new Date(e.target.value)
                        } else {
                            value = ''
                        }
                        break
                    }
                    ; ({ value } = e.target)
                    break
                case 'string':
                    if (form.type === 'timestamp') {
                        value = e
                    } else {
                        ; ({ value } = e.target)
                    }
                    break
                default:
                    // nothing should goes here.
                    console.log('type = ', type)
                    if (e && e.target) {
                        ; ({ value } = e.target)
                    } else {
                        value = e
                    }
            }
        }

        const validation = utils.validate(form, normalize ? normalize(value) : value)
        setEdit({ source: sourceRef.current, value, normalize, validation })
        onChange(form.key, value)
    }

    return {
        ...state,
        onChangeValidate
    }
}
