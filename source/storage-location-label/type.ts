/** A storage location's QR label, ready to print or show. */
export interface StorageLocationLabel {
  storageLocationId: string;
  /** The label's code (what the QR code's address ends with, and what is typed when the camera can't read it). */
  labelCode: string;
  /** The address the QR code holds (`https://platform.example.com/s/7K3M9QXZ`). */
  address: string;
  /** The location's code (`F-03`), printed big. */
  code: string;
  /** The warehouse's identifier (its words come from the application). */
  warehouseIdentifier: string;
  /** The QR code as a standalone SVG document. */
  svg: string;
}
