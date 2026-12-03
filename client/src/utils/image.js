const CLOUDINARY_UPLOAD = '/upload/';
const EXISTING_TRANSFORM = /^(?:a_|ar_|b_|bo_|c_|co_|dpr_|e_|f_|fl_|g_|h_|l_|o_|q_|r_|t_|u_|w_|x_|y_|z_)/;

/**
 * Adds conservative Cloudinary delivery transformations only when the URL
 * points at an untransformed Cloudinary upload. Existing transformations are
 * left untouched so we never produce invalid chained transformations.
 */
export function optimizeCloudinaryUrl(url, width = 600) {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes(CLOUDINARY_UPLOAD)) {
    return url;
  }

  const [base, rest] = url.split(CLOUDINARY_UPLOAD);
  if (!rest || EXISTING_TRANSFORM.test(rest)) {
    return url;
  }

  return `${base}${CLOUDINARY_UPLOAD}f_auto,q_auto,w_${width}/${rest}`;
}
