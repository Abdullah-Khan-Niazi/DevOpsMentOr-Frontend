// TWO_FACTOR_REQUIRED: backend returns 403 with this exact message when the
// user has 2FA enabled but no TOTP code was supplied. The form switches to a
// separate 6-digit step and re-submits credentials + code.
export const TWO_FACTOR_CODE = 'TWO_FACTOR_REQUIRED';
