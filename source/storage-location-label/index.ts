import { writeQrCodeSvg } from "@sharadox/qr-code-web-library/qr-code-svg";
import type { StorageLocation } from "@sharadox/stock-web-library/stock/type";
import type { StorageLocationLabel } from "@sharadox/stock-web-library/storage-location-label/type";

/**
 * A storage location's label: its codes, the address its QR code holds (the application's: `labelAddress` turns a
 * label code into it, such as `https://platform.example.com/s/<code>`, which opens the location's page), and the QR
 * code as SVG (from qr-code-web-library).
 *
 * @example
 * const label = createStorageLocationLabel(location, (code) => `https://platform.example.com/s/${code}`);
 * label.svg; // "<svg …>"
 */
export function createStorageLocationLabel(
  location: StorageLocation,
  labelAddress: (labelCode: string) => string,
): StorageLocationLabel {
  const address = labelAddress(location.labelCode);
  return {
    storageLocationId: location.id,
    labelCode: location.labelCode,
    address,
    code: location.code,
    warehouseIdentifier: location.warehouseIdentifier,
    svg: writeQrCodeSvg(address, { label: location.code }),
  };
}
