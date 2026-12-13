using NSubstitute;
using Project.Application.Exceptions;
using Project.Application.Features.Interfaces;
using Project.Application.Features.Services;
using Xunit;

namespace Project.LegacyApi.Tests;

public class DomainBatchTests
{
    [Fact]
    public async Task Empty_batches_only_request_ids()
    {
        var servers = Substitute.For<IServerService>();
        servers.GetActiveIds().Returns(new List<int>());
        var domains = new DomainService(null!, null!, servers, null!, null!);
        await domains.ChangeDomain();
        await domains.ChangeSubDomain();
        await domains.ChangeTcp();
        await servers.Received(3).GetActiveIds();
        Assert.Equal(3, servers.ReceivedCalls().Count());
    }

    [Fact]
    public async Task Tcp_stops_when_first_server_is_missing()
    {
        var servers = Substitute.For<IServerService>();
        servers.GetActiveIds().Returns(new List<int> { 7, 9 });
        var domains = new DomainService(null!, null!, servers, null!, null!);
        await Assert.ThrowsAsync<NotFoundException>(() => domains.ChangeTcp());
        await servers.Received(1).Detail("7");
        await servers.DidNotReceive().Detail("9");
    }
}
