// Binary suffix keeps static hosts from applying Content-Encoding twice.
export async function unpack(response) {
    if (!response.ok) throw new Error('Missing data: ' + response.url);
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).json();
}
