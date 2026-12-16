declare module "mammoth/mammoth.browser" {
  export interface MammothResult {
    value: string;
  }

  export interface MammothHtmlResult {
    value: string;
  }

  export function extractRawText(options: { arrayBuffer: ArrayBuffer }): Promise<MammothResult>;
  export function convertToHtml(options: { arrayBuffer: ArrayBuffer }): Promise<MammothHtmlResult>;

  const mammoth: {
    extractRawText(options: { arrayBuffer: ArrayBuffer }): Promise<MammothResult>;
    convertToHtml(options: { arrayBuffer: ArrayBuffer }): Promise<MammothHtmlResult>;
  };

  export default mammoth;
}
