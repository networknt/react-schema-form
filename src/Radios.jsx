import React from 'react';
import isEqual from 'lodash/isEqual';
import isObject from 'lodash/isObject';
import { styled } from '@mui/system';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import RadioGroup from '@mui/material/RadioGroup';
import Radio from '@mui/material/Radio';
import useSchemaField from './useSchemaField';

const PREFIX = 'Radios';

const classes = {
  formControl: `${PREFIX}-formControl`,
  group: `${PREFIX}-group`,
};

const StyledFormControl = styled(FormControl)(({ theme }) => ({
  [`&.${classes.formControl}`]: {
    marginTop: theme.spacing(1),
  },
  [`& .${classes.group}`]: {
    margin: theme.spacing(1, 0),
  },
}));

const Radios = (props) => {
  const {
    form,
    localization: { getLocalizedString },
  } = props;
  const { value, onChangeValidate } = useSchemaField(props);

  // The DOM only holds strings, so track options by position to tell 1 from '1'.
  // Fall back to comparing strings for models that stored a typed value as text.
  const exactIndex = form.titleMap.findIndex((item) => isEqual(item.value, value));
  const canCompareText = value !== undefined && value !== null && !isObject(value);
  const selectedIndex = exactIndex === -1 && canCompareText
    ? form.titleMap.findIndex((item) => !isObject(item.value) && String(item.value) === String(value))
    : exactIndex;

  const onSelected = (selected) => {
    onChangeValidate({ target: { value: selected } }, selected);
  };

  const renderItems = (currentForm) => currentForm.titleMap.map((item, index) => (
    <FormControlLabel
      // eslint-disable-next-line react/no-array-index-key
      key={index}
      control={<Radio checked={index === selectedIndex} onChange={() => onSelected(item.value)} />}
      label={item.name && getLocalizedString(item.name)}
      value={item.value}
      disabled={currentForm.readonly}
    />
  ));

  return (
    <StyledFormControl
      component="fieldset"
      className={classes.formControl}
      {...form.otherProps}
    >
      <FormLabel component="legend" required={form.required}>
        {form.title && getLocalizedString(form.title)}
      </FormLabel>
      <RadioGroup
        name={form.title}
        className={classes.group}
      >
        {renderItems(form)}
      </RadioGroup>
    </StyledFormControl>
  );
};

export default Radios;
