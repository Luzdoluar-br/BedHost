// Só o que o BedBridge usa dos módulos Beta (@minecraft/server-net e @minecraft/server-admin). Os pacotes de tipos não são instalados no projeto.
declare module "@minecraft/server-net" {
  export enum HttpRequestMethod {
    Get = "Get",
    Post = "Post",
  }
  export class HttpHeader {
    constructor(key: string, value: string);
  }
  export class HttpRequest {
    constructor(uri: string);
    body: string;
    headers: HttpHeader[];
    method: HttpRequestMethod;
    timeout: number;
    uri: string;
    addHeader(key: string, value: string): HttpRequest;
    setBody(body: string): HttpRequest;
    setMethod(method: HttpRequestMethod): HttpRequest;
  }
  export class HttpResponse {
    readonly body: string;
    readonly status: number;
  }
  export const http: { request(request: HttpRequest): Promise<HttpResponse> };
}

declare module "@minecraft/server-admin" {
  export const secrets: { get(name: string): string | undefined };
  export const variables: { get(name: string): unknown };
}
