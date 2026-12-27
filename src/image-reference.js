export const imageId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const imageFields = ['heroImage','artwork'];
export const imageReference = value => typeof value === 'string' && value.startsWith('image:') && imageId.test(value.slice(6))
  ? value.slice(6) : null;

export const selectedImage = (values,field) => values?.uploadedImage || values?.[field];
export const renderedImage = (images,values,field) => Object.hasOwn(images,values.uploadedImage)
  ? values.uploadedImage : values[field];
