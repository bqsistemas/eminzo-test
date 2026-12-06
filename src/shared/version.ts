// The service version, shared by the panel and the service. Both import it from here, so the
// value is written in one place and never travels through the API.
// It must not import Node or DOM APIs: both type checks compile this file.

/** The version of the service. */
export const SERVICE_VERSION = "1.0.0";
