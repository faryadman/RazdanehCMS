using Microsoft.AspNetCore.Mvc;
using NSubstitute;
using Project.Application.Contracts.Persistence;
using Project.Application.DTOs.Server;
using Project.Application.Features.Services;
using Project.Application.Features.Interfaces;
using Project.Web.AndroidAppsProject.Areas.Admin.Controllers;
using Xunit;

namespace Project.LegacyApi.Tests;

public class ServerConfigSaveTests
{
    [Theory]
    [InlineData(true, "1")]
    [InlineData(false, "0")]
    public async Task Duplicate_preserves_panel_status(bool valid, string status)
    {
        var service = Substitute.For<IServerService>();
        if (!valid)
            service.Duplicate(7).Returns(Task.FromException(new InvalidServerConfigException()));

        var panel = new ServersController(service, null!, null!, null!, null!, null!);
        var result = Assert.IsType<JsonResult>(await panel.Duplicate(7));
        var payload = System.Text.Json.JsonSerializer.SerializeToElement(result.Value);
        Assert.Equal(status, payload.GetProperty("status").GetString());
        await service.Received(1).Duplicate(7);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    [InlineData("{\"private\":}")]
    [InlineData("{\"x\":1,\"x\":2}")]
    [InlineData("{} []")]
    public async Task BadConfigStopsBeforeRepositoryAndReturnsPanelError(string? json)
    {
        var repository = Substitute.For<IServerRepository>();
        var service = new ServerService(repository, null!, null!, null!, null!, null!);
        var panel = new ServersController(service, null!, null!, null!, null!, null!);
        var create = new CreateServerDTO { Config = json! };
        var edit = new EditServerDTO { Config = json! };
        foreach (var result in new[] { await panel.Create(create), await panel.CreateAd(create),
                                      await panel.Edit(edit), await panel.EditAd(edit) })
        {
            var error = Assert.IsType<BadRequestObjectResult>(result);
            var errors = Assert.IsType<string[]>(error.Value!.GetType().GetProperty("errors")!.GetValue(error.Value));
            Assert.Contains("ذخیره نشد", Assert.Single(errors));
            Assert.DoesNotContain("private", errors[0]);
        }
        Assert.Empty(repository.ReceivedCalls());
    }
}
