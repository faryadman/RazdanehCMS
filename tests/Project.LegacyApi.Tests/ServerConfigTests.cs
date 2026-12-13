using Project.Application.Features.Services;
using Xunit;

namespace Project.LegacyApi.Tests;

public class ServerConfigTests
{
    [Theory]
    [InlineData("null")]
    [InlineData("true")]
    [InlineData("123456789012345678901")]
    [InlineData("[{},false,null]")]
    [InlineData("\"hello\"")]
    [InlineData("{\"custom\": [1,2]}")]
    public void ReadsAnyRoot(string input)
    {
        Assert.True(ServerConfig.TryRead(input, out var root));
        Assert.Equal(input, root.GetRawText());
        Assert.Same(input, ServerConfig.Render(input, "host", "test.invalid"));
    }

    [Fact]
    public void SeparatesLocalAddressFromLinkedRedirect()
    {
        const string input = """
        {"outbounds":[
          {"tag":"other","settings":{"redirect":"wrong.invalid:80"}},
          {"tag":"proxy","settings":{"vnext":[{"address":"127.0.0.1","port":27774}]},
           "streamSettings":{"sockopt":{"dialerProxy":"transport"}}},
          {"tag":"transport","settings":{"redirect":"example.invalid:27774"}}]}
        """;
        Assert.True(ServerConfig.TryRead(input, out var root));
        Assert.Equal("127.0.0.1", ServerConfig.Address(root));
        Assert.Equal("example.invalid:27774", ServerConfig.Redirect(root));
        Assert.Same(input, ServerConfig.Render(input, "", "test.invalid"));
    }

    [Theory]
    [InlineData("{bad @host")]
    [InlineData("{\"x\":\"@host\",\"x\":1}")]
    [InlineData("  {\"@host\":\"text @host\"} ")]
    public void LeavesAmbiguousOrUnmatchedTextAlone(string input)
        => Assert.Same(input, ServerConfig.Render(input, "host", "test.invalid"));

    [Fact]
    public void ReplacesOnlyWholeValues()
    {
        const string input = """  {"@host":["@host","@host2",1.00,"a@host"]} """;
        var output = ServerConfig.Render(input, "host", "test.invalid");
        Assert.Matches("""^  \{"@host":\["[0-9]+\.test\.invalid","@host2",1\.00,"a@host"\]\} $""", output);
    }
}
