using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Project.Application.DTOs.Server;
using Project.Application.Features.Interfaces;
using Project.Application.Features.Services;

namespace Project.Web.AndroidAppsProject.Areas.Admin.Controllers
{
    [Area("Admin")]
    public class ServersController : Controller
    {
        private readonly IServerService _serverService;
        private readonly IServerLogService _serverLogService;
        private readonly IBlackListService _blackListService;
        private readonly IDomainService _domainService;
        private readonly IMemoryCache _memoryCache;
        private readonly IConfiguration _configuration;
        private readonly string? _password;
        public ServersController(IServerService serverService, IBlackListService blackListService, IServerLogService serverLogService, IDomainService domainService, IMemoryCache memoryCache, IConfiguration configuration)

        {
            _serverService = serverService;
            _blackListService = blackListService;
            _serverLogService = serverLogService;
            _domainService = domainService;
            _memoryCache = memoryCache;
            _configuration = configuration;
            _password = Environment.GetEnvironmentVariable("API_PASSWORD");
        }

        public IActionResult Index(int? groupId, int? appId)
        {
            ViewBag.GroupId = groupId;
            ViewBag.AppId = appId;
            return View();
        }
        public IActionResult AdIndex(int? groupId, int? appId)
        {
            ViewBag.GroupId = groupId;
            ViewBag.AppId = appId;
            return View();
        }
        public async Task<IActionResult> List(int? groupId, int? appId, bool isAd, int filter)
        {
            var data = await _serverService.GetWithFilter(groupId, appId, isAd, filter);
            return Json(data);
        }
        private async Task<IActionResult> SaveServer(Func<Task> save, bool duplicate = false)
        {
            try
            {
                await save();
                return Json(new { status = "1", message = "done successfully" });
            }
            catch (InvalidServerConfigException ex)
            {
                // Duplicate uses the status callback. Forms retain their input on HTTP 400.
                if (duplicate) return Json(new { status = "0", message = ex.Message });
                return BadRequest(new { errors = new[] { ex.Message } });
            }
        }

        public async Task<IActionResult> Create(CreateServerDTO input)
        {
            return await SaveServer(() => _serverService.Create(input));
        }
        public async Task<IActionResult> CreateAd(CreateServerDTO input)
        {
            input.IsAd = true;
            return await SaveServer(() => _serverService.Create(input));
        }
        public async Task<IActionResult> Detail(int id)
        {
            var server = await _serverService.Detail(id);
            return Json(server);
        }
        public async Task<IActionResult> Edit(EditServerDTO input)
        {
            return await SaveServer(() => _serverService.Edit(input));
        }
        public async Task<IActionResult> EditAd(EditServerDTO input)
        {
            return await SaveServer(() => _serverService.Edit(input));
        }
        public async Task<IActionResult> ToggleIsAvailableInput(int id)
        {
            await _serverService.ToggleIsAvailableInput(id);
            return Json(new { status = "1", message = "done successfully" });
        }
        public async Task<IActionResult> Delete(int id)
        {
            await _serverService.Delete(id);
            return Json(new { status = "1", message = "done successfully" });
        }
        public async Task<IActionResult> Duplicate(int id)
        {
            return await SaveServer(() => _serverService.Duplicate(id), duplicate: true);
        }
        public async Task<IActionResult> MassDelete(string ids)
        {
            foreach (var item in ids.Split("_"))
            {
                await _serverService.Delete(int.Parse(item));
            }
            return Json(new { status = "1", message = "done successfully" });
        }
        public async Task<IActionResult> AddToBlackList(int id)
        {
            var server = await _serverService.Detail(id);
            await _blackListService.Create(server.Id, server.Ip);
            return Json(new { status = "1", message = "done successfully" });
        }
        public async Task<IActionResult> BlackList(int? id)
        {
            ViewBag.Servers = await _serverService.GetAllIds();
            ViewBag.ServerId = id;
            return View();
        }
        [Route("/admin/[controller]/blackList/create")]
        public async Task<IActionResult> Create(string ip, int serverId)
        {
            var server = await _serverService.Detail(serverId);
            await _blackListService.Create(serverId, ip);
            return Json(new { status = "1", message = "done successfully" });
        }
        [Route("/admin/[controller]/blackList/getData")]
        public async Task<IActionResult> GetBlackListData(int? id)
        {
            ViewBag.ServerId = id;
            var data = await _blackListService.List(id);
            return Json(data);
        }
        [Route("/admin/[controller]/blackList/delete")]
        public async Task<IActionResult> DeleteBlackList(int blackListId)
        {
            await _blackListService.Delete(blackListId);
            return Json(new { status = "1", message = "done successfully" });
        }
        [Route("/admin/[controller]/blackList/MassDelete")]
        public async Task<IActionResult> BlackListMassDelete(string ids)
        {
            foreach (var item in ids.Split("_"))
            {
                await _blackListService.Delete(int.Parse(item));
            }
            return Json(new { status = "1", message = "done successfully" });
        }

        [Route("/admin/[controller]/getZoneIds")]
        public async Task<IActionResult> GetZoneIds()
        {
            try
            {
                await _domainService.InitZoneId();
                return Json(new { status = "1", message = "done successfully" });
            }
            catch (Exception ex)
            {
                return Json(new { status = "0", message = ex.Message });
            }
        }
        public async Task<IActionResult> RefreshSubdomain(string id)
        {
            foreach (var item in id.Split("_"))
            {
                await _domainService.ChangeSubDomain(item);
            }
            return Json(new { status = "1", message = "done successfully" });
        }
        public async Task<IActionResult> RefreshDomain(string id)
        {
            foreach (var item in id.Split("_"))
            {
                await _domainService.ChangeDomain(item);
            }
            return Json(new { status = "1", message = "done successfully" });
        }
        public async Task<IActionResult> RefreshTcp(string id)
        {
            foreach (var item in id.Split("_"))
            {
                await _domainService.ChangeTcp(item);
            }
            return Json(new { status = "1", message = "done successfully" });
        }
        public async Task<IActionResult> MassDnsDelete(string ids)
        {
            foreach (var item in ids.Split("_"))
            {
                await _domainService.DeleteDnsAsync(item);
            }
            return Json(new { status = "1", message = "done successfully" });
        }
        public IActionResult Logs(int serverId)
        {
            ViewBag.ServerId = serverId;
            return View();
        }

        public async Task<IActionResult> ChangeServerAddressInput(string address)
        {
            var listServer = await _serverService.GetAllIds();
            foreach (var id in listServer)
            {
                var server = await _serverService.Detail(id);
                var config = server.Config;
                var updatedJsonString = _domainService.SetServerAddressStrings(config, address).ToString();
                server.Config = updatedJsonString;
                await _serverService.UpdateServer(server);
            }
            return Json(new { status = "1", message = "done successfully" });
        }

        public async Task<IActionResult> ChangeDomain(string id)
        {
            return Json(new { status = "1", message = await _domainService.ChangeDomain(id) });
        }
        public async Task<IActionResult> ChangeSubDomain(string id)
        {
            return Json(new { status = "1", message = await _domainService.ChangeSubDomain(id) });
        }
        public async Task<IActionResult> CreateDnsRecord(string id)
        {
            return Json(new { status = "1", message = await _domainService.CreateDnsAsync(id) });
        }
        public async Task<IActionResult> DeleteDnsRecord(string id)
        {
            return Json(new { status = "1", message = await _domainService.DeleteDnsAsync(id) });
        }
        public async Task<IActionResult> DeleteTcpDnsRecord(string id)
        {
            return Json(new { status = "1", message = await _domainService.DeleteTcpDnsAsync(id) });
        }
        [Route("/admin/[controller]/Logs/list")]
        public async Task<IActionResult> LogsList(int serverId)
        {
            var data = await _serverLogService.ListByServer(serverId);
            return Json(data);
        }


        public IActionResult AllLogs()
        {
            return View();
        }
        [Route("/admin/[controller]/Logs/getAllLogsStatistics")]
        public IActionResult GetAllLogsStatistics()
        {
            var data = _serverLogService.GetAllLogsStatistics();
            return Json(data);
        }
        [Route("/admin/[controller]/getStatisticsServer")]
        public IActionResult GetStatisticsServer(string password)
        {
            if (_password == null)
            {
                return StatusCode(500, new { Message = "Environment variable 'API_PASSWORD' is not set." });
            }
            if (password != _password)
            {
                return Unauthorized(new { Message = "Invalid Password" });
            }
            var data = _serverLogService.GetAllLogsStatistics();
            return Json(data);
        }
    }
}
