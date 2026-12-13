#nullable enable
using System;
using System.IO;
using System.Text;
using System.Text.Json;

namespace Project.Application.Features.Services;

public static class ServerConfig
{
    private const int MaxRenderedBytes = 4 * 1024 * 1024;
    private static readonly JsonDocumentOptions Options = new()
    {
        MaxDepth = 64,
        AllowDuplicateProperties = false
    };

    public static void ValidateForSave(string? input)
    {
        if (!TryRead(input, out _))
            throw new InvalidServerConfigException();
    }

    public static bool TryRead(string? input, out JsonElement root)
    {
        root = default;
        if (string.IsNullOrWhiteSpace(input)) return false;
        try
        {
            root = JsonElement.Parse(input, Options);
            return true;
        }
        catch (JsonException) { return false; }
        catch (ArgumentException) { return false; }
    }

    private static JsonElement Field(JsonElement node, string key) =>
        node.ValueKind == JsonValueKind.Object && node.TryGetProperty(key, out var value)
            ? value : default;

    private static string? Text(JsonElement node) =>
        node.ValueKind == JsonValueKind.String ? node.GetString() : null;

    private static JsonElement Tagged(JsonElement root, string tag)
    {
        var items = Field(root, "outbounds");
        if (items.ValueKind != JsonValueKind.Array) return default;
        JsonElement match = default;
        foreach (var item in items.EnumerateArray())
        {
            if (Text(Field(item, "tag")) != tag) continue;
            if (match.ValueKind != JsonValueKind.Undefined) return default;
            match = item;
        }
        return match;
    }

    public static string? Address(JsonElement root)
    {
        var list = Field(Field(Tagged(root, "proxy"), "settings"), "vnext");
        return list.ValueKind == JsonValueKind.Array && list.GetArrayLength() == 1
            ? Text(Field(list[0], "address")) : null;
    }

    public static string? Redirect(JsonElement root)
    {
        var stream = Field(Tagged(root, "proxy"), "streamSettings");
        var tag = Text(Field(Field(stream, "sockopt"), "dialerProxy"));
        if (string.IsNullOrWhiteSpace(tag) || tag == "proxy") return null;
        return Text(Field(Field(Tagged(root, tag), "settings"), "redirect"));
    }

    public static string Render(string input, string? key, string? domain)
    {
        if (string.IsNullOrEmpty(input) || string.IsNullOrWhiteSpace(key) ||
            string.IsNullOrWhiteSpace(domain) || domain.Length > 233 ||
            input.Length > MaxRenderedBytes || !input.Contains('@') ||
            Uri.CheckHostName(domain) != UriHostNameType.Dns || !TryRead(input, out _))
            return input;

        // Copy untouched byte ranges to preserve whitespace, escapes and numeric precision.
        var bytes = Encoding.UTF8.GetBytes(input);
        if (bytes.Length > MaxRenderedBytes) return input;
        var reader = new Utf8JsonReader(bytes);
        var marker = "@" + key;
        using var output = new MemoryStream();
        int offset = 0;
        byte[]? replacement = null;
        while (reader.Read())
        {
            if (reader.TokenType != JsonTokenType.String || !reader.ValueTextEquals(marker))
                continue;
            replacement ??= JsonSerializer.SerializeToUtf8Bytes($"{DateTime.Now.Ticks}.{domain}");
            int prefix = (int)reader.TokenStartIndex - offset;
            if (output.Length + prefix + replacement.Length > MaxRenderedBytes) return input;
            output.Write(bytes, offset, prefix);
            output.Write(replacement);
            offset = (int)reader.BytesConsumed;
        }
        if (offset == 0 || output.Length + bytes.Length - offset > MaxRenderedBytes) return input;
        output.Write(bytes, offset, bytes.Length - offset);
        return Encoding.UTF8.GetString(output.GetBuffer(), 0, (int)output.Length);
    }
}

public sealed class InvalidServerConfigException : Project.Application.Exceptions.BadRequestException
{
    public InvalidServerConfigException()
        : base("کانفیگ ذخیره نشد. JSON را از نظر خالی بودن، خطای نگارشی، کلید تکراری یا عمق بیشتر از ۶۴ بررسی کنید.") { }
}
